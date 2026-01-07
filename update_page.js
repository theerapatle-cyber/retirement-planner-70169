const fs = require('fs');
const path = 'app/page.tsx';
const content = fs.readFileSync(path, 'utf8');
const lines = content.split('\n');

// Keep lines 1-36 (Indices 0-35)
const header = lines.slice(0, 36).join('\n');

// Find the start of HomePage
const startIdx = lines.findIndex(l => l.includes('export default function HomePage() {'));

if (startIdx === -1) {
    console.error("Could not find HomePage");
    process.exit(1);
}

const body = lines.slice(startIdx).join('\n');

const newImports = `
import { FormState, Allocation, MemberProfile, InsurancePlan } from "@/types";
import { RetirementInputs, CalculationResult, MonteCarloResult, InsurancePlanInput, ExpenseRow } from "@/types/calculations";
import { formatNumber, formatNumber2, formatInputDisplay, parseInputValue, round2 } from "@/helpers/formatters";
import { initialForm } from "@/helpers/initialState";
import { buildRetirementInputs } from "@/calculations/inputBuilder";
import { calculateRetirement } from "@/calculations/retirement";
import { runMonteCarlo } from "@/calculations/monteCarlo";
import { buildProjectionSeries } from "@/calculations/projectionSeries";
import { calculateDeathBenefitAtAge } from "@/calculations/insurance";
import { calculateFamilySummary } from "@/calculations/familySummary";

import { LoginScreen } from "@/components/LoginScreen";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import { SmallStepButton, RoundStepButton } from "@/components/buttons";
import { InfoIcon, CloseIcon, TargetIcon, ChevronDown, ChevronUp, TableIcon } from "@/components/icons";
`;

const newContent = header + "\n" + newImports + "\n" + body;

fs.writeFileSync(path, newContent);
console.log("Successfully updated " + path);
