
export type InsurancePlanInput = {
    id: string;
    active: boolean;
    name: string;
    type: string;
    coverageAge: number;
    sumAssured: number;
    useSurrender: boolean;
    surrenderAge: number;
    surrenderValue: number;
    pensionAmount: number;
    pensionStartAge: number;
    pensionEndAge: number;
    maturityAmount: number;
    cashBackAmount: number;
    cashBackFrequency: number;
    assumedReturn: number;
    pensionPercent: number;
    unequalPension: boolean;
    deathBenefitPrePension: number;
    pensionTiers: { startAge: number; endAge: number; amount: number }[];
    surrenderMode?: "single" | "table";
    surrenderTableData?: { age: number; amount: string }[];
};

export type RetirementInputs = {
    gender: "male" | "female";
    currentAge: number;
    retireAge: number;
    lifeExpectancy: number;
    currentSavings: number;
    monthlySaving: number;
    expectedReturn: number;
    inflation: number;
    savingMode: "flat" | "step5";
    stepIncrements: { age: number; monthlySaving: number }[];
    retireFundOther: number;
    retireMonthlyIncome: number;
    retireReturnAfter: number;
    retireExtraExpense: number;
    retireSpendTrendPercent: number;
    retireSpecialAnnual: number;
    legacyFund: number;
    returnMode: "avg" | "custom";
    allocations: {
        name: string;
        weight: number;
        expectedReturn: number;
        volatility: number;
    }[];
    insurancePlans: InsurancePlanInput[];
};

export type ExpenseRow = {
    age: number;
    monthly: number;
    yearly: number;
};

export type CalculationResult = {
    targetFund: number;
    projectedFund: number;
    gap: number;
    yearsToRetire: number;
    yearsInRetirement: number;
    fvExpenseMonthly: number;
    totalLifetimeExpense: number;
    nominalReturnPre: number;
    nominalReturnPost: number;
    successProbability: number;
    status: "enough" | "short";
    monthlyNeeded: number;
    expenseSchedule: ExpenseRow[];
    fvLumpSum: number;
    fvAnnuity: number;
    insuranceCashInflow: number;
};

export type MonteCarloResult = {
    probability: number;
    p5: number;
    p50: number;
    p95: number;
    finalBalances: { balance: number; pass: boolean }[];
    p5Series: number[];
    p50Series: number[];
    p95Series: number[];
};
