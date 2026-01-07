import { InsurancePlan } from "../types/forms";

export const calculateDeathBenefitAtAge = (plan: InsurancePlan, age: number) => {
    const sumAssured = Number(String(plan.sumAssured).replace(/,/g, ""));
    const coverageAge = Number(plan.coverageAge);

    // Basic Coverage Check
    if (age > coverageAge) return 0;

    // Surrender Check
    if (plan.useSurrender && plan.surrenderAge && age > Number(plan.surrenderAge)) return 0;

    // Annuity Logic (Depletion Check)
    if (plan.type === "บำนาญ") {
        const dbPre = Number(String(plan.deathBenefitPrePension).replace(/,/g, ""));
        let currentDB = sumAssured;
        if (age < Number(plan.pensionStartAge) && dbPre > 0) currentDB = dbPre;

        // Calculate accumulated pension to reduce DB
        let accumulatedPension = 0;
        let startAge = Number(plan.pensionStartAge);
        if (plan.unequalPension && plan.pensionTiers?.length > 0) {
            const minTierStart = Math.min(...(plan.pensionTiers || []).map(t => Number(t.startAge)));
            startAge = minTierStart;
        }

        if (age >= startAge) {
            for (let pastAge = startAge; pastAge < age; pastAge++) {
                let pastAmount = 0;
                if (plan.unequalPension && plan.pensionTiers) {
                    const tier = plan.pensionTiers.find(t => pastAge >= Number(t.startAge) && pastAge <= Number(t.endAge));
                    pastAmount = tier ? Number(String(tier.amount).replace(/,/g, "")) : 0;
                } else {
                    if (pastAge >= Number(plan.pensionStartAge) && pastAge <= (Number(plan.pensionEndAge) || 100)) {
                        let pAmt = Number(String(plan.pensionAmount).replace(/,/g, ""));
                        if (Number(plan.pensionPercent) > 0) pAmt = (sumAssured * Number(plan.pensionPercent)) / 100;
                        pastAmount = pAmt;
                    }
                }
                accumulatedPension += pastAmount;
            }
            currentDB = Math.max(0, currentDB - accumulatedPension);
        }
        return currentDB;
    }

    return sumAssured;
};
