import { MemberProfile, FormState, Allocation } from "../types/forms";
import { buildRetirementInputs } from "./inputBuilder";
import { calculateRetirement } from "./retirement";

export function calculateFamilySummary(
    members: MemberProfile[],
    currentMemberId: string,
    currentData: {
        form: FormState;
        gender: "male" | "female";
        savingMode: "flat" | "step5";
        returnMode: "avg" | "custom";
        allocations: Allocation[];
    }
) {
    let totalTarget = 0;
    let totalProjected = 0;
    let totalGap = 0;
    let totalMonthlySavingsCurrent = 0;
    let totalMonthlyNeeded = 0;

    members.forEach(m => {
        // Use active state for current member to support live updates
        const isCurrent = String(m.id) === String(currentMemberId);

        // Logic from the component
        const inputs = buildRetirementInputs({
            form: isCurrent ? currentData.form : m.form,
            gender: isCurrent ? currentData.gender : m.gender,
            savingMode: isCurrent ? currentData.savingMode : m.savingMode,
            returnMode: isCurrent ? currentData.returnMode : m.returnMode,
            allocations: isCurrent ? currentData.allocations : m.allocations
        });

        const res = calculateRetirement(inputs);
        totalTarget += res.targetFund;
        totalProjected += res.projectedFund;
        totalGap += res.gap;

        // Accumulate Monthly Data
        totalMonthlySavingsCurrent += inputs.monthlySaving;
        totalMonthlyNeeded += res.monthlyNeeded;
    });

    return {
        totalTarget,
        totalProjected,
        totalGap,
        memberCount: members.length,
        totalMonthlySavingsCurrent,
        totalMonthlyNeeded
    };
}
