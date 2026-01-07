import { RetirementInputs, CalculationResult, InsurancePlanInput } from "../types/calculations";

export function buildProjectionSeries(inputs: RetirementInputs, result: CalculationResult) {
    const {
        currentAge, retireAge, lifeExpectancy, currentSavings, monthlySaving, expectedReturn,
        savingMode, stepIncrements, returnMode, allocations, inflation,
        retireFundOther, retireMonthlyIncome, retireExtraExpense, retireSpecialAnnual, retireReturnAfter,
        insurancePlans
    } = inputs;

    const startAge = Math.max(0, Math.floor(Number(currentAge) || 0));
    const endAge = Math.max(startAge, Math.floor(Number(lifeExpectancy) || startAge));
    const totalYears = endAge - startAge;

    let r_pre = expectedReturn / 100;
    if (returnMode === "custom" && allocations.length > 0) {
        const sumW = allocations.reduce((s, a) => s + (a.weight || 0), 0);
        if (sumW > 0) {
            const r = allocations.reduce((s, a) => s + (a.weight || 0) * (a.expectedReturn || 0), 0) / sumW;
            r_pre = r / 100;
        }
    }

    const r_post = retireReturnAfter / 100;
    const r_inf = (inflation || 0) / 100;
    const expenseAnnualAtRetire = (retireExtraExpense * 12) * Math.pow(1 + r_inf, Math.max(0, retireAge - startAge));
    const incomeAnnualAtRetire = (retireMonthlyIncome * 12);
    const specialAnnualAtRetire = (retireSpecialAnnual || 0) * Math.pow(1 + r_inf, Math.max(0, retireAge - startAge));

    const labels: string[] = [];
    const actual: number[] = [];
    const required: number[] = [];

    let balance = currentSavings || 0;
    const targetTotal = result.targetFund || 0;

    for (let y = 0; y <= totalYears; y++) {
        const age = startAge + y;
        labels.push(String(age));

        // Insurance Inflow Check (Sum of all plans)
        let insuranceInflow = 0;
        insurancePlans.forEach((plan: InsurancePlanInput) => {
            if (!plan.active) return;

            // 1. Surrender Logic
            if (plan.useSurrender && plan.surrenderValue > 0 && age === plan.surrenderAge) {
                insuranceInflow += plan.surrenderValue;
            }

            // 2. Maturity (Endowment)
            if (plan.type === "สะสมทรัพย์" && age === plan.coverageAge) {
                insuranceInflow += plan.maturityAmount;
            }

            // 3. Cash Back (Endowment)
            if (plan.type === "สะสมทรัพย์" && plan.cashBackAmount > 0) {
                const policyYear = age - Number(currentAge); // Fixed to use number
                if (policyYear > 0 && policyYear % plan.cashBackFrequency === 0 && age <= plan.coverageAge) {
                    insuranceInflow += plan.cashBackAmount;
                }
            }

            // 4. Pension (Annuity)
            if (plan.type === "บำนาญ") {
                if (plan.unequalPension && plan.pensionTiers && plan.pensionTiers.length > 0) {
                    for (const tier of plan.pensionTiers) {
                        if (age >= tier.startAge && age <= tier.endAge) {
                            insuranceInflow += tier.amount;
                        }
                    }
                } else {
                    let pensionAmt = plan.pensionAmount;
                    if (plan.pensionPercent > 0) {
                        pensionAmt = (plan.sumAssured * plan.pensionPercent) / 100;
                    }
                    if (age >= plan.pensionStartAge && age <= plan.pensionEndAge) {
                        insuranceInflow += pensionAmt;
                    }
                }
            }
        });

        if (y > 0) {
            if (age <= retireAge) {
                balance = balance * (1 + r_pre);
                let monthly = monthlySaving || 0;
                if (savingMode === "step5" && stepIncrements && stepIncrements.length > 0) {
                    for (const step of stepIncrements) {
                        if (age - 1 >= step.age && step.monthlySaving > 0) {
                            monthly = step.monthlySaving;
                        }
                    }
                }
                balance += monthly * 12;
                balance += insuranceInflow;
            } else {
                balance = balance * (1 + r_post);
                const yearsInRetireSoFar = age - retireAge - 1;
                const expenseThisYear = expenseAnnualAtRetire * Math.pow(1 + r_inf, Math.max(0, yearsInRetireSoFar));
                const specialThisYear = specialAnnualAtRetire * Math.pow(1 + r_inf, Math.max(0, yearsInRetireSoFar));
                const incomeThisYear = incomeAnnualAtRetire;
                const netWithdrawal = Math.max(0, expenseThisYear + specialThisYear - incomeThisYear);

                balance += insuranceInflow;
                balance -= netWithdrawal;
                if (!Number.isFinite(balance) || balance < 0) balance = Math.max(0, balance);
            }
        } else {
            // Initial year inflow check (e.g. if surrender immediately? unlikely but consistent)
            if (insuranceInflow > 0) {
                balance += insuranceInflow;
            }
        }

        if (age === retireAge && y > 0) {
            balance += (retireFundOther || 0);
        }

        actual.push(Math.max(0, balance));
        required.push(targetTotal);
    }

    return { labels, actual, required };
}
