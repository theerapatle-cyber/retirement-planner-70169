import { FormState, Allocation } from "../types/forms";
import { RetirementInputs } from "../types/calculations";

export function buildRetirementInputs(opts: {
    form: FormState;
    gender: "male" | "female";
    savingMode: "flat" | "step5";
    returnMode: "avg" | "custom";
    allocations: Allocation[];
}): RetirementInputs {
    const { form, gender, savingMode, returnMode, allocations } = opts;
    const num = (v: string) => {
        const val = Number(String(v || "").replace(/,/g, ""));
        return isNaN(val) ? 0 : val;
    };

    const stepIncrements =
        savingMode === "step5"
            ? [
                { age: 35, monthlySaving: num(form.savingAt35) },
                { age: 40, monthlySaving: num(form.savingAt40) },
                { age: 45, monthlySaving: num(form.savingAt45) },
                { age: 50, monthlySaving: num(form.savingAt50) },
                { age: 55, monthlySaving: num(form.savingAt55) },
            ]
            : [];

    const allocs =
        returnMode === "custom"
            ? allocations.map((a) => ({
                name: a.name,
                weight: Number(a.weight || 0),
                expectedReturn: Number(a.expectedReturn || 0),
                volatility: Number(a.volatility || 0),
            }))
            : [];

    const insurancePlans = form.insurancePlans.map(p => ({
        id: p.id,
        active: p.active,
        name: p.planName,
        type: p.type,
        coverageAge: num(p.coverageAge),
        sumAssured: num(p.sumAssured),
        useSurrender: p.type === "ชั่วระยะเวลา" ? false : p.useSurrender,
        surrenderAge: num(p.surrenderAge),
        surrenderValue: num(p.surrenderValue),
        pensionAmount: num(p.pensionAmount),
        pensionStartAge: num(p.pensionStartAge),
        pensionEndAge: num(p.pensionEndAge),
        maturityAmount: num(p.maturityAmount),
        cashBackAmount: num(p.cashBackAmount),
        cashBackFrequency: num(p.cashBackFrequency) || 1,
        assumedReturn: p.type === "Unit Linked" ? 0 : num(p.assumedReturn),
        pensionPercent: num(p.pensionPercent),
        unequalPension: p.unequalPension,
        deathBenefitPrePension: num(p.deathBenefitPrePension),
        pensionTiers: (p.pensionTiers || []).map(t => ({
            startAge: num(t.startAge),
            endAge: num(t.endAge),
            amount: num(t.amount)
        })),
    }));

    return {
        gender,
        currentAge: num(form.currentAge),
        retireAge: num(form.retireAge),
        lifeExpectancy: num(form.lifeExpectancy),
        currentSavings: num(form.currentSavings),
        monthlySaving: num(form.monthlySaving),
        expectedReturn: num(form.expectedReturn),
        inflation: num(form.inflation),
        savingMode,
        stepIncrements,
        retireFundOther: num(form.retireFundOther),
        retireMonthlyIncome: num(form.retireMonthlyIncome),
        retireReturnAfter: num(form.retireReturnAfter),
        retireExtraExpense: num(form.retireExtraExpense),
        retireSpendTrendPercent: num(form.retireSpendTrendPercent),
        retireSpecialAnnual: num(form.retireSpecialAnnual),
        legacyFund: num(form.legacyFund),
        returnMode,
        allocations: allocs,
        insurancePlans,
    };
}
