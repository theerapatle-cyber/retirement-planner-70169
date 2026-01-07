import { RetirementInputs, MonteCarloResult, InsurancePlanInput } from "../types/calculations";
import { randomNormal } from "../helpers/math";

export function runMonteCarlo(inputs: RetirementInputs, numSimulations = 1500, volatility = 0.06): MonteCarloResult {
    const {
        currentAge,
        retireAge,
        lifeExpectancy,
        currentSavings,
        monthlySaving,
        expectedReturn,
        inflation,
        retireExtraExpense,
        retireMonthlyIncome,
        retireReturnAfter,
        retireFundOther,
        legacyFund,
        insurancePlans
    } = inputs;

    const yearsToRetire = Math.max(0, retireAge - currentAge);
    const totalYears = Math.max(0, lifeExpectancy - currentAge);
    const r_inf = inflation / 100;
    const r_pre = expectedReturn / 100;
    const r_post = retireReturnAfter / 100;

    const sims: number[][] = [];
    const finalBalances: { balance: number; pass: boolean }[] = [];
    let successCount = 0;

    for (let s = 0; s < numSimulations; s++) {
        let balance = currentSavings;
        const series: number[] = [];
        for (let y = 0; y <= totalYears; y++) {
            const age = currentAge + y;
            series.push(balance);

            // Insurance Inflow Logic (Sum of all plans)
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
                    const policyYear = age - currentAge; // Assuming policy starts at currentAge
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

            if (age < retireAge) {
                const ret = randomNormal(r_pre, volatility);
                balance = balance * (1 + ret);
                balance += monthlySaving * 12;
                balance += insuranceInflow;
            } else if (age === retireAge) {
                const ret = randomNormal(r_pre, volatility);
                balance = balance * (1 + ret);
                balance += (retireFundOther || 0);
                balance += insuranceInflow;
            } else {
                const ret = randomNormal(r_post, volatility);
                balance = balance * (1 + ret);
                const yearsInRetireSoFar = age - retireAge - 1;
                const expenseThisYear = (retireExtraExpense * 12) * Math.pow(1 + r_inf, yearsToRetire + Math.max(0, yearsInRetireSoFar));
                const incomeThisYear = retireMonthlyIncome * 12;
                const withdraw = Math.max(0, expenseThisYear - incomeThisYear);

                balance += insuranceInflow;
                balance -= withdraw;
            }
            if (!Number.isFinite(balance)) balance = 0;
        }

        const everZeroDuringRetire = series.some((v, idx) => {
            const age = currentAge + idx;
            if (age < retireAge) return false;
            return v <= 0;
        });

        const finalBalance = series[series.length - 1] || 0;
        const passed = !everZeroDuringRetire && finalBalance >= (legacyFund || 0);
        if (passed) successCount++;
        sims.push(series);
        finalBalances.push({ balance: finalBalance, pass: passed });
    }

    const p5Series: number[] = [];
    const p50Series: number[] = [];
    const p95Series: number[] = [];

    for (let y = 0; y <= totalYears; y++) {
        const arr = sims.map((s) => Math.max(0, s[y] || 0)).sort((a, b) => a - b);
        const n = arr.length;
        if (n === 0) {
            p5Series.push(0); p50Series.push(0); p95Series.push(0);
        } else {
            const idx = (p: number) => Math.floor((n - 1) * p);
            p5Series.push(arr[idx(0.05)]);
            p50Series.push(arr[idx(0.5)]);
            p95Series.push(arr[idx(0.95)]);
        }
    }
    const finalIndex = Math.max(0, totalYears);
    return {
        probability: successCount / numSimulations,
        p5: p5Series[finalIndex] || 0,
        p50: p50Series[finalIndex] || 0,
        p95: p95Series[finalIndex] || 0,
        finalBalances,
        p5Series, p50Series, p95Series
    };
}
