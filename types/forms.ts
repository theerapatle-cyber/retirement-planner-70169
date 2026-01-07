
export type InsurancePlan = {
    id: string;
    active: boolean;
    expanded?: boolean;
    planName: string;
    type: string;
    coverageAge: string;
    sumAssured: string;
    useSurrender: boolean;
    surrenderAge: string;
    surrenderValue: string;
    pensionAmount: string;
    pensionStartAge: string;
    pensionEndAge: string;
    maturityAmount: string;
    cashBackAmount: string;
    cashBackFrequency: string;
    assumedReturn: string;
    pensionPercent: string;
    unequalPension: boolean;
    deathBenefitPrePension: string;
    pensionTiers: { startAge: string; endAge: string; amount: string }[];
    surrenderMode?: "single" | "table";
    surrenderTableData?: { age: number; amount: string }[];
};

export type Allocation = {
    id: number;
    name: string;
    weight: string;
    expectedReturn: string;
    volatility: string;
};

export type FormState = {
    currentAge: string;
    retireAge: string;
    lifeExpectancy: string;

    currentSavings: string;
    monthlySaving: string;
    expectedReturn: string;
    inflation: string;
    savingAt35: string;
    savingAt40: string;
    savingAt45: string;
    savingAt50: string;
    savingAt55: string;

    retireFundOther: string;
    retireMonthlyIncome: string;
    retireReturnAfter: string;
    retireExtraExpense: string;
    retireSpendTrendPercent: string;
    retireSpecialAnnual: string;
    legacyFund: string;
    retireNote: string;

    insurancePlans: InsurancePlan[];
    selectedPlanId: string | null;

    planName: string;
};

export type MemberProfile = {
    id: string;
    name: string;
    relation: "self" | "spouse" | "child" | "father" | "mother" | "relative";
    gender: "male" | "female";
    savingMode: "flat" | "step5";
    returnMode: "avg" | "custom";
    retireSpendMode: "flat" | "step5";
    allocations: Allocation[];
    form: FormState;
};
