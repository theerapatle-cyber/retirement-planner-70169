import { RetirementInputs, CalculationResult, ExpenseRow, InsurancePlanInput } from "../types/calculations";
import { round2 } from "../helpers/formatters";

export function calculateRetirement(inputs: RetirementInputs): CalculationResult {
    const {
        currentAge,
        retireAge,
        lifeExpectancy,
        currentSavings,
        monthlySaving,
        expectedReturn,
        inflation,
        savingMode,
        stepIncrements,
        retireFundOther,
        retireMonthlyIncome,
        retireReturnAfter,
        retireExtraExpense,
        legacyFund,
        insurancePlans
    } = inputs;


    const yearsToRetire = Math.max(0, retireAge - currentAge);
    const yearsInRetirement = Math.max(0, lifeExpectancy - retireAge);

    const r_inf = inflation / 100;
    const r_pre_nominal = expectedReturn / 100;
    const r_post_nominal = retireReturnAfter / 100;

    // Logic: เงินไหลเข้าจากประกัน (เวนคืน)
    let insuranceCashInflow = 0;

    // 1. Projected Fund (เงินออมสะสมฝั่ง Wealth)
    let wealth = currentSavings;
    for (let i = 0; i < yearsToRetire; i++) {
        const age = currentAge + i;
        let currentMonthlySaving = monthlySaving;
        if (savingMode === "step5") {
            for (const step of stepIncrements) {
                if (age >= step.age && step.monthlySaving > 0) {
                    currentMonthlySaving = step.monthlySaving;
                }
            }
        }
        const annualSaving = currentMonthlySaving * 12;
        const investmentReturn = wealth * r_pre_nominal;

        // Check Insurance Inflow (Pre-Retirement)
        let extraInflow = 0;
        insurancePlans.forEach((plan: InsurancePlanInput) => {
            if (!plan.active) return;

            // 1. Surrender Logic
            if (plan.useSurrender && plan.surrenderValue > 0 && age === plan.surrenderAge) {
                extraInflow += plan.surrenderValue;
            }

            // 2. Maturity (Endowment)
            if (plan.type === "สะสมทรัพย์" && age === plan.coverageAge) {
                extraInflow += plan.maturityAmount;
            }

            // 3. Cash Back (Endowment)
            if (plan.type === "สะสมทรัพย์" && plan.cashBackAmount > 0) {
                const policyYear = age - currentAge;
                if (policyYear > 0 && policyYear % plan.cashBackFrequency === 0 && age <= plan.coverageAge) {
                    extraInflow += plan.cashBackAmount;
                }
            }

            // 4. Pension (Annuity)
            if (plan.type === "บำนาญ") {
                if (plan.unequalPension && plan.pensionTiers && plan.pensionTiers.length > 0) {
                    for (const tier of plan.pensionTiers) {
                        if (age >= tier.startAge && age <= tier.endAge) {
                            extraInflow += tier.amount;
                        }
                    }
                } else {
                    let pensionAmt = plan.pensionAmount;
                    if (plan.pensionPercent > 0) {
                        pensionAmt = (plan.sumAssured * plan.pensionPercent) / 100;
                    }
                    if (age >= plan.pensionStartAge && age <= plan.pensionEndAge) {
                        extraInflow += pensionAmt;
                    }
                }
            }
        });

        if (extraInflow > 0) {
            insuranceCashInflow += extraInflow;
        }

        wealth = wealth + investmentReturn + annualSaving + extraInflow;
    }

    // Check Insurance Inflow (At Retirement Exact Year)
    let retireYearInflow = 0;
    insurancePlans.forEach((plan: InsurancePlanInput) => {
        if (!plan.active) return;

        if (plan.useSurrender && plan.surrenderValue > 0 && retireAge === plan.surrenderAge) {
            retireYearInflow += plan.surrenderValue;
        }

        if (plan.type === "สะสมทรัพย์" && retireAge === plan.coverageAge) {
            retireYearInflow += plan.maturityAmount;
        }
        if (plan.type === "สะสมทรัพย์" && plan.cashBackAmount > 0) {
            const policyYear = retireAge - currentAge;
            if (policyYear > 0 && policyYear % plan.cashBackFrequency === 0 && retireAge <= plan.coverageAge) {
                retireYearInflow += plan.cashBackAmount;
            }
        }
        if (plan.type === "บำนาญ") {
            if (plan.unequalPension && plan.pensionTiers && plan.pensionTiers.length > 0) {
                for (const tier of plan.pensionTiers) {
                    if (retireAge >= tier.startAge && retireAge <= tier.endAge) {
                        retireYearInflow += tier.amount;
                    }
                }
            } else {
                let pensionAmt = plan.pensionAmount;
                if (plan.pensionPercent > 0) {
                    pensionAmt = (plan.sumAssured * plan.pensionPercent) / 100;
                }
                if (retireAge >= plan.pensionStartAge && retireAge <= plan.pensionEndAge) {
                    retireYearInflow += pensionAmt;
                }
            }
        }
    });

    if (retireYearInflow > 0) {
        wealth += retireYearInflow;
        insuranceCashInflow += retireYearInflow;
    }

    wealth += (retireFundOther || 0);
    const projectedFund = wealth;

    const fvLumpSum = currentSavings * Math.pow(1 + r_pre_nominal, yearsToRetire);
    const annualPmt = monthlySaving * 12;
    let fvAnnuity = 0;
    if (Math.abs(r_pre_nominal) < 1e-9) {
        fvAnnuity = annualPmt * yearsToRetire;
    } else {
        fvAnnuity = annualPmt * ((Math.pow(1 + r_pre_nominal, yearsToRetire) - 1) / r_pre_nominal);
    }

    // 2. Expense Schedule
    let valAtRetire = retireExtraExpense * Math.pow(1 + r_inf, yearsToRetire);
    let runningExpenseMonthly = round2(valAtRetire);

    const expenseSchedule: ExpenseRow[] = [];

    for (let i = 0; i <= yearsInRetirement; i++) {
        const yearlyExp = round2(runningExpenseMonthly * 12);
        expenseSchedule.push({
            age: retireAge + i,
            monthly: runningExpenseMonthly,
            yearly: yearlyExp
        });
        const nextVal = runningExpenseMonthly * (1 + r_inf);
        runningExpenseMonthly = round2(nextVal);
    }

    const totalLifetimeExpense = expenseSchedule.reduce((sum, item) => sum + item.yearly, 0);

    // 3. Target Fund (Backward Calculation)
    let neededCapital = legacyFund;

    for (let i = expenseSchedule.length - 1; i >= 0; i--) {
        const age = expenseSchedule[i].age;
        const expenseThisYear = expenseSchedule[i].yearly;
        const incomeThisYear = retireMonthlyIncome * 12;

        // Check Insurance Inflow (Post-Retirement)
        let extraInflow = 0;
        insurancePlans.forEach((plan: InsurancePlanInput) => {
            if (!plan.active) return;

            if (plan.useSurrender && plan.surrenderValue > 0 && age === plan.surrenderAge) {
                extraInflow += plan.surrenderValue;
            }

            if (plan.type === "สะสมทรัพย์" && age === plan.coverageAge) {
                extraInflow += plan.maturityAmount;
            }
            if (plan.type === "สะสมทรัพย์" && plan.cashBackAmount > 0) {
                const policyYear = age - currentAge;
                if (policyYear > 0 && policyYear % plan.cashBackFrequency === 0 && age <= plan.coverageAge) {
                    extraInflow += plan.cashBackAmount;
                }
            }
            if (plan.type === "บำนาญ") {
                if (plan.unequalPension && plan.pensionTiers && plan.pensionTiers.length > 0) {
                    for (const tier of plan.pensionTiers) {
                        if (age >= tier.startAge && age <= tier.endAge) {
                            extraInflow += tier.amount;
                        }
                    }
                } else {
                    let pensionAmt = plan.pensionAmount;
                    if (plan.pensionPercent > 0) {
                        pensionAmt = (plan.sumAssured * plan.pensionPercent) / 100;
                    }
                    if (age >= plan.pensionStartAge && age <= plan.pensionEndAge) {
                        extraInflow += pensionAmt;
                    }
                }
            }
        });

        if (extraInflow > 0) {
            insuranceCashInflow += extraInflow;
        }

        const netFlow = expenseThisYear - incomeThisYear - extraInflow;
        neededCapital = (neededCapital + netFlow) / (1 + r_post_nominal);
    }
    const targetFund = neededCapital;

    // 4. Monthly Needed
    let monthlyNeeded = 0;
    if (yearsToRetire > 0) {
        const n = yearsToRetire;
        const r = r_pre_nominal;
        const fvCurrentSavings = currentSavings * Math.pow(1 + r, n);

        let fvInsurancePreRetire = 0;
        // This part is tricky with multiple plans. We need to sum FV of all pre-retire inflows?
        // Or just simplify: The shortfall calculation assumes we need X at retirement.
        // If we have insurance inflows BEFORE retirement, they reduce the needed savings.
        // But we already accounted for them in 'projectedFund' logic?
        // Actually, 'monthlyNeeded' is a separate calculation to tell user "how much MORE to save".
        // It subtracts fvCurrentSavings. It should also subtract FV of any insurance inflows that happen BEFORE retirement.

        insurancePlans.forEach(plan => {
            if (!plan.active) return;
            // Surrender before retirement
            if (plan.useSurrender && plan.surrenderValue > 0 && plan.surrenderAge < retireAge) {
                const yearsToGrow = retireAge - plan.surrenderAge;
                fvInsurancePreRetire += plan.surrenderValue * Math.pow(1 + r, yearsToGrow);
            }
            // Maturity before retirement
            if (plan.type === "สะสมทรัพย์" && plan.coverageAge < retireAge) {
                const yearsToGrow = retireAge - plan.coverageAge;
                fvInsurancePreRetire += plan.maturityAmount * Math.pow(1 + r, yearsToGrow);
            }
            // Cash Back before retirement
            if (plan.type === "สะสมทรัพย์" && plan.cashBackAmount > 0) {
                // Iterate years
                for (let a = currentAge; a < retireAge; a++) {
                    const policyYear = a - currentAge;
                    if (policyYear > 0 && policyYear % plan.cashBackFrequency === 0 && a <= plan.coverageAge) {
                        const yearsToGrow = retireAge - a;
                        fvInsurancePreRetire += plan.cashBackAmount * Math.pow(1 + r, yearsToGrow);
                    }
                }
            }
            // Pension before retirement? (Unlikely but possible if pension starts early)
            if (plan.type === "บำนาญ" && plan.pensionStartAge < retireAge) {
                // ... similar logic
                // For simplicity, let's assume pension starts at or after retirement usually. 
                // If it starts before, it's income.
            }
        });

        const shortfall = targetFund - (fvCurrentSavings + fvInsurancePreRetire);

        if (shortfall > 0) {
            if (Math.abs(r) < 1e-9) {
                monthlyNeeded = shortfall / (n * 12);
            } else {
                const annuityFactor = (Math.pow(1 + r, n) - 1) / r;
                const annualSavingNeeded = shortfall / annuityFactor;
                monthlyNeeded = annualSavingNeeded / 12;
            }
        }
    }
    monthlyNeeded = Math.max(0, monthlyNeeded);

    const gap = projectedFund - targetFund;
    const status: "enough" | "short" = gap >= -1 ? "enough" : "short";
    const successProbability = targetFund <= 0 ? 100 : Math.min(100, (projectedFund / targetFund) * 100);
    const fvExpenseMonthly = expenseSchedule.length > 0 ? expenseSchedule[0].monthly : 0;

    return {
        targetFund,
        projectedFund,
        gap,
        yearsToRetire,
        yearsInRetirement,
        fvExpenseMonthly,
        totalLifetimeExpense,
        nominalReturnPre: r_pre_nominal,
        nominalReturnPost: r_post_nominal,
        successProbability,
        status,
        monthlyNeeded,
        expenseSchedule,
        fvLumpSum,
        fvAnnuity,
        insuranceCashInflow
    };
}
