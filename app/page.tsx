"use client";

import * as React from "react";
import Image from "next/image";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ChartOptions,
} from "chart.js";
import { Line } from "react-chartjs-2";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

/* ---------- Chart.js Register ---------- */
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);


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

export default function HomePage() {
  /* Family State */
  const [familyMembers, setFamilyMembers] = React.useState<MemberProfile[]>([]);
  const [currentMemberId, setCurrentMemberId] = React.useState<string>("primary");
  const [showFamilyPanel, setShowFamilyPanel] = React.useState(false);
  const [showFamilySummaryModal, setShowFamilySummaryModal] = React.useState(false);

  const [form, setForm] = React.useState<FormState>(initialForm);
  const [inputStep, setInputStep] = React.useState(1); // 1=Personal, 2=Financial, 3=Goal
  const [showResult, setShowResult] = React.useState(false);
  const [gender, setGender] = React.useState<"male" | "female">("male");
  const [relation, setRelation] = React.useState<"self" | "spouse" | "child" | "father" | "mother" | "relative">("self");
  const [savingMode, setSavingMode] = React.useState<"flat" | "step5">("flat");
  const [returnMode, setReturnMode] = React.useState<"avg" | "custom">("avg");
  const [retireSpendMode, setRetireSpendMode] = React.useState<"flat" | "step5">("flat");

  const [allocations, setAllocations] = React.useState<Allocation[]>([
    { id: 1, name: "หุ้น", weight: "70", expectedReturn: "8", volatility: "15" },
    { id: 2, name: "ตราสารหนี้", weight: "25", expectedReturn: "4", volatility: "5" },
    { id: 3, name: "เงินสด/ทอง", weight: "5", expectedReturn: "2", volatility: "2" },
  ]);

  const hasData = React.useMemo(() => {
    const age = Number(String(form.currentAge).replace(/,/g, ""));
    const retire = Number(String(form.retireAge).replace(/,/g, ""));
    return age > 0 && retire > 0;
  }, [form.currentAge, form.retireAge]);

  const [showSumAssured, setShowSumAssured] = React.useState(true);
  const [showActualSavings, setShowActualSavings] = React.useState(true);


  const [insuranceExpanded, setInsuranceExpanded] = React.useState(false);
  const [showInsuranceTable, setShowInsuranceTable] = React.useState(false);

  // Modals
  const [showExpenseModal, setShowExpenseModal] = React.useState(false);
  const [expenseModalTab, setExpenseModalTab] = React.useState<"details" | "formula">("details");

  const [showTargetModal, setShowTargetModal] = React.useState(false);
  const [targetModalTab, setTargetModalTab] = React.useState<"details" | "formula">("details");

  const [showProjectedModal, setShowProjectedModal] = React.useState(false);
  const [projectedModalTab, setProjectedModalTab] = React.useState<"details" | "formula">("details");

  const [showMonteCarloDetails, setShowMonteCarloDetails] = React.useState(false);
  const [openTables, setOpenTables] = React.useState<Record<string | number, boolean>>({});
  const [isInsuranceListOpen, setIsInsuranceListOpen] = React.useState(true);

  const toggleTable = (id: string | number) => {
    setOpenTables(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const [planSaved, setPlanSaved] = React.useState(false);
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);

  const PLAN_KEY = "retirement-plan-default-v2";
  const FAMILY_KEY = "retirement-family-v1";

  /* ---------- Family Logic ---------- */
  // Sync current form to the active member in the family list (call this before switching)
  const syncCurrentToFamily = React.useCallback(() => {
    setFamilyMembers(prev => {
      const idx = prev.findIndex(m => m.id === currentMemberId);
      if (idx === -1) return prev;
      const updated = [...prev];
      updated[idx] = {
        ...updated[idx],
        form,
        gender,
        relation,
        savingMode,
        returnMode,
        retireSpendMode,
        allocations,
      };
      // Save to local storage immediately for persistence
      if (typeof window !== "undefined") {
        window.localStorage.setItem(FAMILY_KEY, JSON.stringify(updated));
      }
      return updated;
    });
  }, [currentMemberId, form, gender, relation, savingMode, returnMode, retireSpendMode, allocations]);

  // Load a specific member into the form
  const loadMember = (member: MemberProfile) => {
    setForm(member.form);
    setGender(member.gender);
    setRelation(member.relation || "child");
    setSavingMode(member.savingMode);
    setReturnMode(member.returnMode);
    setRetireSpendMode(member.retireSpendMode);
    setAllocations(member.allocations);
    setCurrentMemberId(member.id);
  };

  const handleSwitchMember = (id: string) => {
    if (id === currentMemberId) return;

    // We'll do it manually to ensure order:
    const targetMember = familyMembers.find(m => m.id === id);
    if (!targetMember) return;

    // Update the *previous* member in the list
    const updatedList = familyMembers.map(m => {
      if (m.id === currentMemberId) {
        return {
          ...m,
          form, gender, relation, savingMode, returnMode, retireSpendMode, allocations
        };
      }
      return m;
    });

    setFamilyMembers(updatedList);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(FAMILY_KEY, JSON.stringify(updatedList));
    }

    // Load new
    loadMember(targetMember);
  };

  const handleAddMember = () => {
    // Save current first
    const updatedList = familyMembers.map(m => {
      if (m.id === currentMemberId) {
        return {
          ...m,
          form, gender, relation, savingMode, returnMode, retireSpendMode, allocations
        };
      }
      return m;
    });

    const newId = String(Date.now());
    const newMember: MemberProfile = {
      id: newId,
      name: `สมาชิกใหม่ ${updatedList.length + 1}`,
      relation: "child",
      form: { ...initialForm, currentAge: "0", planName: `แผนของสมาชิก ${updatedList.length + 1}` },
      gender: "male",
      savingMode: "flat",
      returnMode: "avg",
      allocations: [
        { id: 1, name: "หุ้น", weight: "70", expectedReturn: "8", volatility: "15" },
        { id: 2, name: "ตราสารหนี้", weight: "25", expectedReturn: "4", volatility: "5" },
        { id: 3, name: "เงินสด/ทอง", weight: "5", expectedReturn: "2", volatility: "2" },
      ],
      retireSpendMode: "flat"
    };

    const newList = [...updatedList, newMember];
    setFamilyMembers(newList);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(FAMILY_KEY, JSON.stringify(newList));
    }

    // Switch to new member
    loadMember(newMember);
  };

  const handleRemoveMember = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (familyMembers.length <= 1) {
      alert("ต้องมีสมาชิกอย่างน้อย 1 คน");
      return;
    }
    if (confirm("ต้องการลบสมาชิกคนนี้ใช่ไหม?")) {
      const newList = familyMembers.filter(m => m.id !== id);
      setFamilyMembers(newList);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(FAMILY_KEY, JSON.stringify(newList));
      }
      // If we deleted the current member, switch to the first one
      if (id === currentMemberId) {
        loadMember(newList[0]);
      }
    }
  };

  // Aggregate Family Data
  const getFamilySummary = () => {
    // We need to calculate for ALL members. 
    // WARNING: This is expensive if we run full monte carlo.
    // For summary, we might just run deterministic 'calculateRetirement'.
    // NOTE: 'form' is only the current member. We need to iterate 'familyMembers', 
    // BUT we must make sure the CURRENT member info in 'familyMembers' is up to date 
    // or we merge it on the fly.

    // Use stored state only (update on Save)
    const relevantMembers = familyMembers;

    let totalTarget = 0;
    let totalProjected = 0;
    let totalGap = 0;
    let totalMonthlySavingsCurrent = 0;
    let totalMonthlyNeeded = 0;

    relevantMembers.forEach(m => {
      // Use active state for current member to support live updates
      const isCurrent = String(m.id) === String(currentMemberId);

      const inputs = buildRetirementInputs({
        form: isCurrent ? form : m.form,
        gender: isCurrent ? gender : m.gender,
        savingMode: isCurrent ? savingMode : m.savingMode,
        returnMode: isCurrent ? returnMode : m.returnMode,
        allocations: isCurrent ? allocations : m.allocations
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
      memberCount: relevantMembers.length,
      totalMonthlySavingsCurrent,
      totalMonthlyNeeded
    };
  };



  /* ---------- Authentication (mock) ---------- */
  const [user, setUser] = React.useState<{ name: string } | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem("mock-user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });


  React.useEffect(() => {
    // Always initialize with default (empty/zero) values as per requirement
    // to reset values to 0 and not show planning info upon entering the system.

    const defaultMember: MemberProfile = {
      id: "primary",
      name: "ฉัน",
      relation: "self",
      form: initialForm,
      gender: "male",
      savingMode: "flat",
      returnMode: "avg",
      totalTarget: 0,
      retireSpendMode: "flat",
      allocations: [
        { id: 1, name: "หุ้น", weight: "70", expectedReturn: "8", volatility: "15" },
        { id: 2, name: "ตราสารหนี้", weight: "25", expectedReturn: "4", volatility: "5" },
        { id: 3, name: "เงินสด/ทอง", weight: "5", expectedReturn: "2", volatility: "2" },
      ]
    } as any;

    setFamilyMembers([defaultMember]);
    setCurrentMemberId("primary");
    setForm(initialForm); // Ensure form is reset
  }, []);

  const handleSavePlan = () => {
    if (typeof window === "undefined") return;

    // Save Legacy
    const payload = { form, gender, relation, savingMode, returnMode, retireSpendMode, allocations };
    window.localStorage.setItem(PLAN_KEY, JSON.stringify(payload));

    // Save Family
    const updatedList = familyMembers.map(m => {
      if (m.id === currentMemberId) {
        return {
          ...m,
          form, gender, relation, savingMode, returnMode, retireSpendMode, allocations
        };
      }
      return m;
    });
    setFamilyMembers(updatedList);
    window.localStorage.setItem(FAMILY_KEY, JSON.stringify(updatedList));

    setPlanSaved(true);
    setSaveMessage("บันทึกแผนเรียบร้อยแล้ว");
    setTimeout(() => setSaveMessage(null), 2500);
  };

  const planButtonLabel = planSaved ? "บันทึกแผน (1/1)" : "บันทึกแผน (0/1)";

  /* ---------- input handling ---------- */
  const handleChange =
    (key: keyof FormState) =>
      (e: React.ChangeEvent<HTMLInputElement> | React.ChangeEvent<HTMLSelectElement> | React.ChangeEvent<HTMLTextAreaElement>) => {
        const target = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
        let value: string | boolean = target instanceof HTMLInputElement && target.type === "checkbox" ? (target as HTMLInputElement).checked : target.value;
        setForm((prev) => ({ ...prev, [key]: typeof prev[key] === "boolean" ? Boolean(value) : (value as string) }));
      };

  const handleNumericFocus = (key: keyof FormState) => (e: React.FocusEvent<HTMLInputElement>) => {
    const raw = String(form[key] || "");
    setForm((prev) => ({ ...prev, [key]: String(raw).replace(/,/g, "") }));
  };

  const handleNumericBlur = (key: keyof FormState) => (e: React.FocusEvent<HTMLInputElement>) => {
    const raw = String(form[key] || "");
    const num = parseInputValue(raw);
    setForm((prev) => ({ ...prev, [key]: formatInputDisplay(num) }));
  };

  const changeBy = (key: keyof FormState, delta: number) => () => {
    const raw = form[key] ?? "0";
    const current = Number(String(raw).replace(/,/g, "")) || 0;
    const next = Math.max(0, current + delta);
    const isFloat = !Number.isInteger(delta);
    const valStr = isFloat ? String(next.toFixed(1)) : String(Math.round(next));
    setForm((prev) => ({ ...prev, [key]: formatInputDisplay(valStr) }));
  };

  /* allocation handlers */
  const updateAllocation = (id: number, field: keyof Allocation) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setAllocations((prev) => prev.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  };

  const removeAllocation = (id: number) => setAllocations((prev) => prev.filter((a) => a.id !== id));
  const addAllocation = () => {
    const nextId = allocations.length ? Math.max(...allocations.map((a) => a.id)) + 1 : 1;
    setAllocations((prev) => [...prev, { id: nextId, name: "สินทรัพย์ใหม่", weight: "0", expectedReturn: "0", volatility: "0" }]);
  };

  const resetRetirement = () => {
    setForm((prev) => ({
      ...prev,
      currentAge: "0",
      retireAge: "0",
      lifeExpectancy: "0",
      currentSavings: "0",
      monthlySaving: "0",
      expectedReturn: "0",
      inflation: "0",
      savingAt35: "0",
      savingAt40: "0",
      savingAt45: "0",
      savingAt50: "0",
      savingAt55: "0",
      retireFundOther: "0",
      retireMonthlyIncome: "0",
      retireReturnAfter: "0",
      retireExtraExpense: "0",
      retireSpendTrendPercent: "0",
      retireSpecialAnnual: "0",
      legacyFund: "0",
      retireNote: "",
      insurancePlans: [],
    }));
    setRetireSpendMode("flat");
    setSavingMode("flat");
    setReturnMode("avg");
    setAllocations([
      { id: 1, name: "หุ้น", weight: "0", expectedReturn: "0", volatility: "0" },
      { id: 2, name: "ตราสารหนี้", weight: "0", expectedReturn: "0", volatility: "0" },
      { id: 3, name: "เงินสด/ทอง", weight: "0", expectedReturn: "0", volatility: "0" },
    ]);
  };

  // --- Handlers for Insurance ---
  const handleAddInsurance = () => {
    setForm(prev => ({ ...prev, insuranceActive: true }));
    setInsuranceExpanded(true);
  }

  const handleDeleteInsurance = () => {
    setForm(prev => ({
      ...prev,
      insuranceActive: false,
      insuranceUseSurrender: false
    }));
    setInsuranceExpanded(false);
  }

  /* ---------- inputs -> numeric model ---------- */
  const inputs = React.useMemo(
    () =>
      buildRetirementInputs({
        form,
        gender,
        savingMode,
        returnMode,
        allocations,
      }),
    [form, gender, savingMode, returnMode, allocations]
  );

  const result = React.useMemo(() => calculateRetirement(inputs), [inputs]);
  const mcResult = React.useMemo(() => runMonteCarlo(inputs, 5, 0.06), [inputs]);

  /* ---------- Insurance Chart Data (Moved Up) ---------- */


  /* ---------- Insurance Chart Data (Moved Up) ---------- */
  const insuranceAges = React.useMemo(() => {
    const start = Number(String(form.currentAge || "30").replace(/,/g, ""));
    const end = 100; // ตารางแสดงถึงอายุ 100 ปี
    const rows: number[] = [];
    for (let age = start; age <= end; age++) rows.push(age);
    return rows;
  }, [form.currentAge]);

  const insuranceChartData = React.useMemo(() => {
    if (!form.insurancePlans || form.insurancePlans.length === 0) return null;

    const currentAge = Number(String(form.currentAge).replace(/,/g, ""));
    // Find max coverage age or life expectancy
    let maxAge = Number(String(form.lifeExpectancy).replace(/,/g, ""));
    form.insurancePlans.forEach(p => {
      if (p.active) {
        maxAge = Math.max(maxAge, Number(p.coverageAge));
      }
    });

    const endAge = maxAge;

    const labels: number[] = [];
    const deathBenefit: number[] = [];
    const cashFlow: number[] = [];
    const cashValue: (number | null)[] = [];

    for (let age = currentAge; age <= endAge; age++) {
      labels.push(age);

      let totalDeathBenefit = 0;
      let totalFlow = 0;
      let totalCashValue = 0;
      let hasCashValue = false;

      form.insurancePlans.forEach(plan => {
        if (!plan.active) return;

        const sumAssured = Number(String(plan.sumAssured).replace(/,/g, ""));
        const coverageAge = Number(plan.coverageAge);

        // 1. Death Benefit
        let currentDB = sumAssured;
        if (plan.type === "บำนาญ") {
          const dbPre = Number(String(plan.deathBenefitPrePension).replace(/,/g, ""));
          const startPension = Number(plan.pensionStartAge);
          if (age < startPension && dbPre > 0) {
            currentDB = dbPre;
          }
        }

        // Check surrender
        if (plan.useSurrender && plan.surrenderAge) {
          const sAge = Number(plan.surrenderAge);
          if (age > sAge) currentDB = 0;
        }

        if (age <= coverageAge) {
          totalDeathBenefit += currentDB;
        }

        // 2. Cash Flow
        // Endowment
        if (plan.type === "สะสมทรัพย์") {
          const maturity = Number(String(plan.maturityAmount).replace(/,/g, ""));
          const cashBack = Number(String(plan.cashBackAmount).replace(/,/g, ""));
          const freq = Number(plan.cashBackFrequency) || 1;

          if (age === coverageAge) totalFlow += maturity;

          const policyYear = age - currentAge;
          if (policyYear > 0 && policyYear % freq === 0 && age <= coverageAge) {
            totalFlow += cashBack;
          }
        }

        // Annuity
        if (plan.type === "บำนาญ") {
          if (plan.unequalPension && plan.pensionTiers && plan.pensionTiers.length > 0) {
            for (const tier of plan.pensionTiers) {
              const tStart = Number(tier.startAge);
              const tEnd = Number(tier.endAge);
              const tAmount = Number(String(tier.amount).replace(/,/g, ""));
              if (age >= tStart && age <= tEnd) {
                totalFlow += tAmount;
              }
            }
          } else {
            const percent = Number(plan.pensionPercent);
            let pension = Number(String(plan.pensionAmount).replace(/,/g, ""));
            if (percent > 0) {
              pension = (sumAssured * percent) / 100;
            }
            const start = Number(plan.pensionStartAge);
            const end = Number(plan.pensionEndAge) || 100;

            if (age >= start && age <= end) {
              totalFlow += pension;
            }
          }
        }

        // 3. Surrender Value
        if (plan.useSurrender && plan.surrenderAge) {
          const sAge = Number(plan.surrenderAge);
          if (age === sAge) {
            totalCashValue += Number(String(plan.surrenderValue).replace(/,/g, ""));
            hasCashValue = true;
          }
        }
      });

      deathBenefit.push(totalDeathBenefit);
      cashFlow.push(totalFlow);
      cashValue.push(hasCashValue ? totalCashValue : null);
    }

    return {
      labels,
      datasets: [
        {
          label: "ผลประโยชน์กรณีเสียชีวิต",
          data: deathBenefit,
          borderColor: "#2970FF", // Primary Blue
          backgroundColor: "rgba(41, 112, 255, 0.1)",
          fill: true,
          tension: 0.3,
          order: 2,
        },
        {
          label: "เงินคืน / บำนาญ",
          data: cashFlow,
          borderColor: "#00B5A3", // Teal
          backgroundColor: "rgba(0, 181, 163, 0.5)",
          type: "bar" as const,
          barThickness: 8,
          borderRadius: 4,
          order: 1,
        },
        {
          label: "มูลค่าเวนคืน",
          data: cashValue,
          borderColor: "#FF9900", // Amber
          backgroundColor: "#FF9900",
          pointRadius: 6,
          pointHoverRadius: 8,
          showLine: false,
          order: 0,
        },
      ],
    };
  }, [form]);

  /* ---------- Helper: Calculate Death Benefit at Age ---------- */
  const calculateDeathBenefitAtAge = (plan: InsurancePlan, age: number) => {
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
        const minTierStart = Math.min(...plan.pensionTiers.map(t => Number(t.startAge)));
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

  /* ---------- build projection chart ---------- */
  const projectionChart = React.useMemo(() => {
    const { labels, actual, required } = buildProjectionSeries(inputs, result);

    // use series from mcResult
    const p5Series = mcResult.p5Series || labels.map(() => 0);
    const p95Series = mcResult.p95Series || labels.map(() => 0);

    // Sum Assured Series (Get from insuranceChartData logic)
    // We need to map the insuranceChartData (which covers 0-100 or similar) to the projection timeline
    const sumAssuredSeries = labels.map(ageStr => {
      const age = Number(ageStr);
      if (!insuranceChartData) return 0;

      // Find index in insuranceChartData
      const idx = insuranceChartData.labels.indexOf(age);
      if (idx !== -1) {
        // dataset[0] is Death Benefit
        return insuranceChartData.datasets[0].data[idx] as number || 0;
      }
      return 0;
    });

    // compute step to avoid overcrowding labels on the x axis
    const maxTicks = 12; // show up to 12 ticks to keep readable (ปรับได้)
    const step = Math.max(1, Math.ceil(labels.length / maxTicks));

    // Calculate dynamic max for Y-axis based on visible main lines (ignoring P95)
    const maxActual = Math.max(...actual);
    const maxRequired = Math.max(...required);
    const maxSumAssured = showSumAssured ? Math.max(...sumAssuredSeries) : 0;
    const maxMain = Math.max(maxActual, maxRequired, maxSumAssured);
    const suggestedMax = Math.ceil((maxMain * 1.1) / 1000000) * 1000000; // +10% padding, round to nearest M

    return {
      data: {
        labels,
        datasets: [
          // Monte Carlo lower (P5)
          {
            label: "P5",
            data: p5Series,
            borderColor: "transparent",
            backgroundColor: "rgba(204, 251, 241, 0.4)", // Teal-100/50 mostly transparent
            pointRadius: 0,
            fill: "+1", // fill to the next dataset (P95)
            tension: 0.4, // Smooth curve
            order: 1,
            hidden: !showActualSavings,
          },
          // Monte Carlo upper (P95)
          {
            label: "P95",
            data: p95Series,
            borderColor: "transparent",
            backgroundColor: "rgba(204, 251, 241, 0.4)", // Teal-100/50
            pointRadius: 0,
            fill: false,
            tension: 0.4, // Smooth curve
            order: 2,
            hidden: !showActualSavings,
          },
          // Actual projected (เส้นหลัก)
          {
            label: "เงินออมคาดว่าจะมี",
            data: actual,
            borderColor: "#0F9D58", // Google Green / Emerald
            backgroundColor: "rgba(16, 185, 129, 0.1)",
            borderWidth: 3,
            tension: 0.3,
            fill: false, // Don't fill under the line, use P5-P95 for area
            pointRadius: 0,
            pointHoverRadius: 6,
            order: 3,
            hidden: !showActualSavings,
          },
          // Target (dashed) - Financial Freedom
          {
            label: "เป้าหมาย",
            data: required,
            borderColor: "#3b82f6", // Blue-500
            borderDash: [8, 8],
            backgroundColor: "transparent",
            pointRadius: 0,
            borderWidth: 2,
            fill: false,
            order: 4,
          },
          // Sum Assured (Aggregated)
          {
            label: "ทุนประกัน",
            data: sumAssuredSeries,
            borderColor: "#FF9900", // Amber
            backgroundColor: "transparent",
            borderWidth: 2,
            stepped: false,
            pointRadius: 0,
            pointHoverRadius: 6,
            pointBackgroundColor: "#FF9900",
            pointBorderColor: "white",
            pointBorderWidth: 2,
            fill: false,
            order: 5,
            hidden: !showSumAssured,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            mode: "index",
            intersect: false,
            backgroundColor: "#ffffff",
            titleColor: "#1e293b",
            bodyColor: "#1e293b",
            borderColor: "#e2e8f0",
            borderWidth: 1,
            titleFont: { size: 16, weight: "bold", family: "'Inter', sans-serif" },
            bodyFont: { size: 14, family: "'Inter', sans-serif" },
            padding: 12,
            displayColors: false,
            callbacks: {
              title: (items: any[]) => {
                if (!items.length) return "";
                return `อายุ ${items[0].label}`;
              },
              label: (ctx: any) => {
                if (ctx.dataset.label === "เงินออมคาดว่าจะมี") {
                  return `เงินออม: ฿${formatNumber(ctx.parsed.y || 0)}`;
                }

                // Custom Tooltip for Sum Assured
                if (ctx.dataset.label === "ทุนประกัน") {
                  const age = Number(ctx.label);
                  const total = ctx.parsed.y || 0;
                  const lines = [`ทุนประกันรวม: ฿${formatNumber(total)}`];

                  form.insurancePlans.forEach(plan => {
                    if (!plan.active) return;
                    const amount = calculateDeathBenefitAtAge(plan, age);
                    if (amount > 0) {
                      lines.push(`- ${plan.planName}: ฿${formatNumber(amount)}`);
                    }
                  });
                  return lines;
                }

                return null; // Hide other labels
              },
            },
            filter: (item: any) => true, // Allow all
          },
        },
        scales: {
          x: {
            title: { display: true, text: "อายุ (ปี)" },
            grid: { display: false },
            ticks: {
              autoSkip: false,
              callback: function (val: any, index: number) {
                if (index % step !== 0) return "";
                return String(this.getLabelForValue(index));
              },
              maxRotation: 0,
              minRotation: 0,
            },
          },
          y: {
            title: { display: true, text: "จำนวนเงิน" },
            grid: { color: "#f1f5f9" },
            min: 0,
            max: suggestedMax, // Restored per user request to keep graph "high"
            ticks: {
              stepSize: 1000000,
              callback: (v: any) => {
                const val = v as number;
                if (val >= 1000000) return (val / 1000000).toFixed(1) + "M";
                if (val >= 1000) return (val / 1000).toFixed(0) + "k";
                return val;
              },
            },
          },
        },
      } as ChartOptions<"line">,
    };
  }, [inputs, result, mcResult, showSumAssured, showActualSavings, insuranceChartData]);

  /* ---------- Expense Chart Data ---------- */
  const expenseChart = React.useMemo(() => {
    if (!result.expenseSchedule || result.expenseSchedule.length === 0) return null;

    const labels = result.expenseSchedule.map((r) => String(r.age));
    const dataMonthly = result.expenseSchedule.map((r) => r.monthly);

    return {
      data: {
        labels,
        datasets: [
          {
            label: "รายจ่ายต่อเดือน (บาท)",
            data: dataMonthly,
            borderColor: "#B05AD9", // Purple
            backgroundColor: "rgba(176, 90, 217, 0.1)",
            tension: 0.3,
            fill: true,
            pointRadius: 3,
            pointHoverRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top' as const,
            align: 'end' as const,
            labels: {
              boxWidth: 10,
              usePointStyle: true,
              font: { size: 11 }
            }
          },
          tooltip: {
            mode: "index",
            intersect: false,
            callbacks: {
              label: (ctx: any) => `รายจ่าย : ฿ ${formatNumber(ctx.parsed.y || 0)} / เดือน`,
              title: (ctx: any) => `อายุ ${ctx[0].label} ปี`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            title: {
              display: true,
              text: "อายุ (ปี)",
              font: { size: 12 }
            }
          },
          y: {
            beginAtZero: true,
            grid: { color: "#f1f5f9" },
            title: {
              display: true,
              text: "จำนวนเงิน",
              font: { size: 12 }
            },
            ticks: {
              callback: (v) => {
                const val = v as number;
                if (val >= 1000000) return "B" + (val / 1000000).toFixed(1) + "M";
                if (val >= 1000) return "B" + (val / 1000).toFixed(0) + "k";
                return val;
              },
            },
          },
        },
      } as ChartOptions<"line">,
    };
  }, [result.expenseSchedule]);




  /* ---------- Export CSV ---------- */
  const handleExportCSV = () => {
    const { labels, actual, required } = buildProjectionSeries(inputs, result);
    const header = ["age", "actual", "required"];
    const rows = labels.map((lab, i) => [lab, Math.round(actual[i]), Math.round(required[i])]);
    const csv = [header, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${form.planName || "retirement_plan"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ---------- Print ---------- */
  const handlePrint = () => {
    window.print();
  };



  /* ---------- Update displayed formatting ---------- */
  React.useEffect(() => {
    setForm((prev) => {
      const mapping: Partial<FormState> = {};
      const keys: (keyof FormState)[] = [
        "currentSavings", "monthlySaving", "savingAt35", "savingAt40", "savingAt45",
        "savingAt50", "savingAt55", "retireFundOther", "retireMonthlyIncome",
        "retireReturnAfter", "retireExtraExpense", "retireSpendTrendPercent",
        "retireSpecialAnnual", "legacyFund", "currentAge", "retireAge", "lifeExpectancy"
      ];
      let changed = false;
      keys.forEach((k) => {
        const raw = String(prev[k] ?? "");
        const stripped = raw.replace(/,/g, "");
        if (stripped === "") return;
        const num = Number(stripped);
        if (!Number.isNaN(num)) {
          const formatted = formatInputDisplay(String(num));
          if (formatted !== raw) {
            mapping[k] = formatted as any;
            changed = true;
          }
        }
      });
      return changed ? { ...prev, ...mapping } : prev;
    });
  }, []);

  /* ---------- Multiple Insurance Plans Helpers ---------- */
  const addInsurancePlan = () => {
    setIsInsuranceListOpen(true);
    const newId = String(Date.now());
    setForm(prev => ({
      ...prev,
      insurancePlans: [
        ...prev.insurancePlans,
        {
          id: newId,
          active: true,
          expanded: true,
          planName: `New Plan ${prev.insurancePlans.length + 1}`,
          type: "ตลอดชีพ",
          coverageAge: "85",
          sumAssured: "1000000",
          useSurrender: false,
          surrenderAge: "55",
          surrenderValue: "100000",
          pensionAmount: "12000",
          pensionStartAge: "60",
          pensionEndAge: "85",
          maturityAmount: "100000",
          cashBackAmount: "0",
          cashBackFrequency: "1",
          assumedReturn: "5",
          pensionPercent: "0",
          unequalPension: false,
          deathBenefitPrePension: "1000000",
          pensionTiers: [],
          surrenderMode: "single",
          surrenderTableData: [],
        }
      ]
    }));
  };

  const removeInsurancePlan = (id: string) => {
    setForm(prev => ({
      ...prev,
      insurancePlans: prev.insurancePlans.filter(p => p.id !== id)
    }));
  };

  const updateInsurancePlan = (index: number, field: keyof InsurancePlan, value: any) => {
    setForm(prev => {
      const newPlans = [...prev.insurancePlans];
      newPlans[index] = { ...newPlans[index], [field]: value };
      return { ...prev, insurancePlans: newPlans };
    });
  };

  const updateInsurancePlanTier = (planIndex: number, tierIndex: number, field: string, value: string) => {
    setForm(prev => {
      const newPlans = [...prev.insurancePlans];
      const plan = newPlans[planIndex];
      const newTiers = [...(plan.pensionTiers || [])];
      newTiers[tierIndex] = { ...newTiers[tierIndex], [field]: value };
      newPlans[planIndex] = { ...plan, pensionTiers: newTiers };
      return { ...prev, insurancePlans: newPlans };
    });
  };

  const addInsurancePlanTier = (planIndex: number) => {
    setForm(prev => {
      const newPlans = [...prev.insurancePlans];
      const plan = newPlans[planIndex];
      newPlans[planIndex] = {
        ...plan,
        pensionTiers: [...(plan.pensionTiers || []), { startAge: "60", endAge: "85", amount: "0" }]
      };
      return { ...prev, insurancePlans: newPlans };
    });
  };

  const removeInsurancePlanTier = (planIndex: number, tierIndex: number) => {
    setForm(prev => {
      const newPlans = [...prev.insurancePlans];
      const plan = newPlans[planIndex];
      const newTiers = [...(plan.pensionTiers || [])];
      newTiers.splice(tierIndex, 1);
      newPlans[planIndex] = { ...plan, pensionTiers: newTiers };
      return { ...prev, insurancePlans: newPlans };
    });
  };

  const changeInsurancePlanTierAmount = (planIndex: number, tierIndex: number, delta: number) => {
    setForm(prev => {
      const newPlans = [...prev.insurancePlans];
      const plan = newPlans[planIndex];
      const newTiers = [...(plan.pensionTiers || [])];
      const currentVal = Number(newTiers[tierIndex].amount.replace(/,/g, "")) || 0;
      newTiers[tierIndex] = { ...newTiers[tierIndex], amount: String(currentVal + delta) };
      newPlans[planIndex] = { ...plan, pensionTiers: newTiers };
      return { ...prev, insurancePlans: newPlans };
    });
  };

  const updateSurrenderTable = (planIndex: number, age: number, value: string) => {
    setForm(prev => {
      const newPlans = [...prev.insurancePlans];
      const plan = newPlans[planIndex];
      const currentTable = [...(plan.surrenderTableData || [])];
      const exIndex = currentTable.findIndex(d => d.age === age);
      if (exIndex >= 0) {
        currentTable[exIndex] = { ...currentTable[exIndex], amount: value };
      } else {
        currentTable.push({ age, amount: value });
      }
      newPlans[planIndex] = { ...plan, surrenderTableData: currentTable };
      return { ...prev, insurancePlans: newPlans };
    });
  };


  /* ---------- Auth Handlers ---------- */
  const handleLogin = (name: string) => {
    const u = { name };
    setUser(u);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("mock-user", JSON.stringify(u));
    }
  };

  const handleLogout = () => {
    // 1. Clear Persistence
    if (typeof window !== "undefined") {
      window.localStorage.clear();
    }

    // 2. Reset Auth
    setUser(null);

    // 3. Reset Application State
    setForm(initialForm);
    setFamilyMembers([]);
    setCurrentMemberId("primary");
    setInputStep(1);
    setShowResult(false);

    // 4. Reset Settings/Preferences
    setGender("male");
    setRelation("self");
    setSavingMode("flat");
    setReturnMode("avg");
    setRetireSpendMode("flat");

    // 5. Reset Allocations
    setAllocations([
      { id: 1, name: "หุ้น", weight: "70", expectedReturn: "8", volatility: "15" },
      { id: 2, name: "ตราสารหนี้", weight: "25", expectedReturn: "4", volatility: "5" },
      { id: 3, name: "เงินสด/ทอง", weight: "5", expectedReturn: "2", volatility: "2" },
    ]);
  };

  // State-Based Logic: If not logged in, show Login Screen
  if (!user) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const heroImageSrc = gender === "female" ? "/images/retirement/pic2.png" : "/images/retirement/pic1.png";

  if (!user) {
    return <LoginScreen onLogin={(name) => {
      setUser({ name });
      if (typeof window !== "undefined") window.localStorage.setItem("mock-user", JSON.stringify({ name }));
    }} />;
  }

  return (
    <div className="min-h-screen font-sans text-slate-900 selection:bg-blue-100 selection:text-slate-900 overflow-x-hidden">
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${showResult || window.scrollY > 0 ? "bg-white/90 backdrop-blur-md shadow-sm border-b border-slate-200/50" : "bg-transparent"}`}>
        <div className="max-w-[1920px] mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white shadow-lg shadow-slate-900/20">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
              </div>
              <div className="hidden md:block">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-none">Financial Planner</h1>
                <p className="text-[10px] text-slate-500 font-medium pt-1">Personal Retirement Strategy</p>
              </div>
            </div>
            {familyMembers.length > 0 && (
              <div className="hidden md:flex items-center ml-6 px-3 py-1.5 bg-slate-100/50 rounded-full border border-slate-200/60">
                <button onClick={() => setShowFamilyPanel(!showFamilyPanel)} className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-blue-600 transition-colors">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>สมาชิกครอบครัว ({familyMembers.length})</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${showFamilyPanel ? "rotate-180" : ""}`} />
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-4">
            {showResult && (
              <Button variant="outline" onClick={() => setShowResult(false)} className="hidden md:flex rounded-full border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" /></svg>
                แก้ไขแผน
              </Button>
            )}
            <div className="pl-4 border-l border-slate-200 flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <div className="text-xs font-bold text-slate-700">{user.name}</div>
                <button onClick={handleLogout} className="text-[10px] text-slate-400 hover:text-red-500 transition-colors">ออกจากระบบ</button>
              </div>
              <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 border border-white shadow-sm ring-1 ring-slate-100">{user.name.charAt(0)}</div>
            </div>
          </div>
        </div>
        {showFamilyPanel && (
          <div className="absolute top-full left-0 w-full bg-white/95 backdrop-blur-xl border-b border-slate-200 shadow-xl animate-in fade-in slide-in-from-top-2 z-40">
            <div className="max-w-[1920px] mx-auto p-6">
              <div className="flex items-center justify-between mb-4"><h3 className="font-bold text-slate-800">จัดการสมาชิกครอบครัว</h3><Button variant="ghost" size="sm" onClick={() => setShowFamilyPanel(false)}><CloseIcon className="w-4 h-4" /></Button></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {familyMembers.map((m) => (
                  <div key={m.id} onClick={() => { handleSwitchMember(m.id); setShowFamilyPanel(false); }} className={`cursor-pointer rounded-2xl p-4 border transition-all hover:scale-[1.02] active:scale-[0.98] ${m.id === currentMemberId ? "bg-blue-50 border-blue-200 ring-2 ring-blue-500/20" : "bg-white border-slate-200 hover:border-blue-300 hover:shadow-md"}`}>
                    <div className="flex items-center gap-3"><div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white shadow-sm ${m.id === currentMemberId ? "bg-blue-600" : "bg-slate-300"}`}>{m.name.charAt(0)}</div><div><div className={`font-bold ${m.id === currentMemberId ? "text-blue-700" : "text-slate-700"}`}>{m.name}</div><div className="text-xs text-slate-400">{m.relation === "self" ? "เจ้าของบัญชี" : m.relation}</div></div></div>
                    {familyMembers.length > 1 && m.id !== "primary" && (<button onClick={(e) => { handleRemoveMember(m.id, e); }} className="mt-3 w-full py-1 text-[10px] text-red-500 hover:bg-red-50 rounded-lg transition-colors">ลบสมาชิก</button>)}
                  </div>
                ))}
                <div onClick={handleAddMember} className="cursor-pointer rounded-2xl p-4 border border-dashed border-slate-300 bg-slate-50/50 hover:bg-blue-50 hover:border-blue-300 transition-all flex flex-col items-center justify-center text-slate-400 hover:text-blue-600 gap-2 min-h-[100px]"><div className="w-8 h-8 rounded-full bg-white border border-current flex items-center justify-center shadow-sm">+</div><span className="text-xs font-bold">เพิ่มสมาชิก</span></div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* FAMILY PANEL REMOVED (Integrated into Header) */}


      <div className="pt-24 min-h-[calc(100vh-80px)] w-full max-w-[1920px] mx-auto px-4 lg:px-6 relative flex flex-col">

        {/* WIZARD INPUTS */}
        <div className={`flex-1 transition-all duration-700 ease-in-out ${!showResult ? "opacity-100 translate-y-0" : "opacity-0 translate-y-20 hidden pointer-events-none absolute inset-0"}`}>
          <div className="max-w-4xl mx-auto py-8">
            <div className="text-center mb-10">
              <h2 className="text-3xl lg:text-4xl font-black text-slate-900 mb-4 tracking-tight">
                {inputStep === 1 && "เริ่มต้นรู้จักคุณ"} {inputStep === 2 && "สุขภาพการเงินปัจจุบัน"} {inputStep === 3 && "เป้าหมายในอนาคต"}
              </h2>
              <p className="text-lg text-slate-500 max-w-lg mx-auto leading-relaxed">
                {inputStep === 1 && "ข้อมูลพื้นฐานเพื่อเริ่มต้นการวิเคราะห์ที่แม่นยำ"} {inputStep === 2 && "ระบุเงินออม ทรัพย์สิน และการลงทุนที่มีอยู่ปัจจุบัน"} {inputStep === 3 && "วาดภาพชีวิตหลังเกษียณที่คุณต้องการ"}
              </p>
            </div>
            <div className="mb-12 flex justify-center">
              <div className="bg-white/50 backdrop-blur-sm p-2 rounded-full border border-white/60 flex items-center gap-2 shadow-sm">
                {[1, 2, 3].map((step) => (
                  <button
                    key={step}
                    onClick={() => setInputStep(step)}
                    className={`relative w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-500 ${inputStep === step ? "bg-slate-900 text-white shadow-md scale-105" : inputStep > step ? "bg-slate-200 text-slate-600" : "text-slate-400 hover:bg-slate-100"}`}
                  >
                    {step}
                    {inputStep === step && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-1 h-1 bg-slate-900 rounded-full"></span>}
                  </button>
                ))}
              </div>
            </div>
            <div className="glass-card overflow-hidden relative">
              <div className="p-8 lg:p-12">
                {inputStep === 1 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div className="space-y-6">
                      <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">ชื่อแผนของคุณ</Label><Input className="premium-input" placeholder="เช่น แผนเกษียณของฉัน" value={form.planName} onChange={handleChange("planName")} /></div>
                      <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">อายุปัจจุบัน</Label><div className="flex items-center gap-3"><Input className="premium-input font-bold" type="text" value={form.currentAge} onChange={handleChange("currentAge")} onFocus={handleNumericFocus("currentAge")} onBlur={handleNumericBlur("currentAge")} /><div className="flex gap-2"><RoundStepButton onClick={changeBy("currentAge", -1)}>-</RoundStepButton><RoundStepButton onClick={changeBy("currentAge", 1)}>+</RoundStepButton></div></div></div>
                      <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">เพศสภาพ</Label><div className="grid grid-cols-2 gap-3 p-1 bg-slate-50 rounded-2xl border border-slate-200"><button onClick={() => setGender("male")} className={`py-2 rounded-xl text-sm font-bold transition-all ${gender === "male" ? "bg-white text-blue-600 shadow-sm" : "text-slate-400 hover:text-slate-600"}`}>ชาย</button><button onClick={() => setGender("female")} className={`py-2 rounded-xl text-sm font-bold transition-all ${gender === "female" ? "bg-white text-pink-500 shadow-sm" : "text-slate-400 hover:text-slate-600"}`}>หญิง</button></div></div>
                    </div>
                    <div className="space-y-6">
                      <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">เกษียณอายุเมื่อ</Label><div className="flex items-center gap-3"><Input className="premium-input font-bold" type="text" value={form.retireAge} onChange={handleChange("retireAge")} onFocus={handleNumericFocus("retireAge")} onBlur={handleNumericBlur("retireAge")} /><div className="flex gap-2"><RoundStepButton onClick={changeBy("retireAge", -1)}>-</RoundStepButton><RoundStepButton onClick={changeBy("retireAge", 1)}>+</RoundStepButton></div></div></div>
                      <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">อายุขัยคาดการณ์</Label><div className="flex items-center gap-3"><Input className="premium-input font-bold" type="text" value={form.lifeExpectancy} onChange={handleChange("lifeExpectancy")} onFocus={handleNumericFocus("lifeExpectancy")} onBlur={handleNumericBlur("lifeExpectancy")} /><div className="flex gap-2"><RoundStepButton onClick={changeBy("lifeExpectancy", -1)}>-</RoundStepButton><RoundStepButton onClick={changeBy("lifeExpectancy", 1)}>+</RoundStepButton></div></div><p className="text-xs text-slate-400">ควรเผื่ออายุขัยให้อย่างน้อย 85-90 ปี</p></div>
                    </div>
                  </div>
                )}
                {inputStep === 2 && (
                  <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 space-y-6">
                      <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><span className="w-1 h-6 bg-emerald-500 rounded-full"></span> เงินออมและการลงทุน</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2"><Label className="text-sm font-semibold text-slate-600">เงินออมที่มี (บาท)</Label><div className="flex items-center gap-2"><Input className="premium-input font-medium" value={form.currentSavings} onChange={handleChange("currentSavings")} onFocus={handleNumericFocus("currentSavings")} onBlur={handleNumericBlur("currentSavings")} /><div className="flex gap-1"><RoundStepButton onClick={changeBy("currentSavings", 10000)}>+</RoundStepButton></div></div></div>
                        <div className="space-y-2"><Label className="text-sm font-semibold text-slate-600">ออมเพิ่มต่อเดือน</Label><div className="flex items-center gap-2"><Input className="premium-input font-medium" value={form.monthlySaving} onChange={handleChange("monthlySaving")} onFocus={handleNumericFocus("monthlySaving")} onBlur={handleNumericBlur("monthlySaving")} /><div className="flex gap-1"><RoundStepButton onClick={changeBy("monthlySaving", 1000)}>+</RoundStepButton></div></div>
                          <label className="flex items-center gap-2 text-xs text-slate-500 mt-2 cursor-pointer"><input type="checkbox" checked={savingMode === "step5"} onChange={(e) => setSavingMode(e.target.checked ? "step5" : "flat")} className="rounded text-blue-600" /><span>ปรับเพิ่มตามอายุ (Step Up)</span></label>
                        </div>
                      </div>
                    </div>
                    <div className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 space-y-6">
                      <div className="flex items-center justify-between"><h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><span className="w-1 h-6 bg-indigo-500 rounded-full"></span> ผลตอบแทน</h3><div className="flex bg-slate-200 p-0.5 rounded-lg"><button onClick={() => setReturnMode("avg")} className={`px-3 py-1 text-xs font-bold rounded-md ${returnMode === "avg" ? "bg-white shadow-sm" : ""}`}>เฉลี่ยรวม</button><button onClick={() => setReturnMode("custom")} className={`px-3 py-1 text-xs font-bold rounded-md ${returnMode === "custom" ? "bg-white text-indigo-600 shadow-sm" : ""}`}>จัดพอร์ตเอง</button></div></div>
                      {returnMode === "avg" ? (
                        <div className="flex items-center gap-4"><div className="flex-1 space-y-2"><Label className="text-sm font-semibold text-slate-600">ผลตอบแทน (%/ปี)</Label><Input className="h-11 bg-white border-slate-200" value={form.expectedReturn} onChange={handleChange("expectedReturn")} /></div><div className="flex-1 space-y-2"><Label className="text-sm font-semibold text-slate-600">เงินเฟ้อ (%/ปี)</Label><Input className="h-11 bg-white border-slate-200" value={form.inflation} onChange={handleChange("inflation")} /></div></div>
                      ) : (<div className="space-y-3">{allocations.map((a) => (<div key={a.id} className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200"><div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-xs">{a.id}</div><Input className="h-7 text-xs border-0 bg-transparent font-bold" value={a.name} onChange={updateAllocation(a.id, "name")} /><Input className="h-7 text-xs w-20" value={a.weight} onChange={updateAllocation(a.id, "weight")} /></div>))}</div>)}
                    </div>
                    <div className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 space-y-6">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold text-slate-800">จัดการแผน</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setIsInsuranceListOpen(!isInsuranceListOpen)}
                            className="text-sm text-slate-500 hover:text-slate-800 underline decoration-slate-300 underline-offset-4"
                          >
                            {isInsuranceListOpen ? "ย่อ" : "ขยาย"}
                          </button>
                          <Button
                            className="bg-blue-100/50 hover:bg-blue-100 text-blue-600 font-bold text-sm border-none shadow-none rounded-lg px-4 h-9 gap-2"
                            onClick={addInsurancePlan}
                          >
                            + เพิ่มประกัน
                          </Button>
                        </div>
                      </div>

                      <div className={isInsuranceListOpen ? "space-y-4" : "hidden"}>
                        {form.insurancePlans.map((plan, index) => (
                          <div key={plan.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative group animate-in fade-in slide-in-from-bottom-2 duration-300">

                            {/* Card Body (Always visible based on mock) */}
                            <div className="space-y-4">
                              {/* Row 1: Plan Name */}
                              <div className="space-y-2">
                                <Label className="text-xs font-bold text-slate-500">ชื่อแผน</Label>
                                <Input
                                  className="premium-input bg-white h-11 text-base font-semibold text-slate-800"
                                  placeholder="ชื่อกรมธรรม์"
                                  value={plan.planName}
                                  onChange={(e) => updateInsurancePlan(index, "planName", e.target.value)}
                                />
                              </div>

                              {/* Row 2: Type */}
                              {plan.expanded && (
                                <>
                                  <div className="space-y-2">
                                    <Label className="text-xs font-bold text-slate-500">ประเภท</Label>
                                    <div className="relative">
                                      <select
                                        className="w-full h-11 rounded-2xl border-slate-200 text-sm font-medium bg-white appearance-none px-4 outline-none focus:ring-2 focus:ring-blue-100 transition-all cursor-pointer"
                                        value={plan.type}
                                        onChange={e => updateInsurancePlan(index, "type", e.target.value)}
                                      >
                                        <option value="ตลอดชีพ">ตลอดชีพ</option>
                                        <option value="สะสมทรัพย์">สะสมทรัพย์</option>
                                        <option value="บำนาญ">บำนาญ (Pension)</option>
                                        <option value="ชั่วระยะเวลา">ชั่วระยะเวลา (Term)</option>
                                        <option value="Unit Linked">Unit Linked (Investment)</option>
                                      </select>
                                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                      <Label className="text-xs font-bold text-slate-500">คุ้มครองถึงอายุ</Label>
                                      <div className="flex items-center gap-3">
                                        <Input
                                          className="premium-input bg-white h-11 text-base font-semibold text-slate-800"
                                          value={plan.coverageAge}
                                          onChange={e => updateInsurancePlan(index, "coverageAge", e.target.value)}
                                        />
                                        <div className="flex gap-2">
                                          <RoundStepButton onClick={() => updateInsurancePlan(index, "coverageAge", String(Number(plan.coverageAge) - 1))}>-</RoundStepButton>
                                          <RoundStepButton onClick={() => updateInsurancePlan(index, "coverageAge", String(Number(plan.coverageAge) + 1))}>+</RoundStepButton>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="space-y-2">
                                      <Label className="text-xs font-bold text-slate-500">ทุนประกัน</Label>
                                      <div className="flex items-center gap-3">
                                        <Input
                                          className="premium-input bg-white h-11 text-base font-semibold text-slate-800"
                                          value={plan.sumAssured}
                                          onChange={e => updateInsurancePlan(index, "sumAssured", e.target.value)}
                                          onBlur={e => updateInsurancePlan(index, "sumAssured", formatInputDisplay(e.target.value))}
                                        />
                                        <div className="flex gap-2">
                                          <RoundStepButton onClick={() => updateInsurancePlan(index, "sumAssured", String(Math.max(0, Number(String(plan.sumAssured).replace(/,/g, "")) - 100000)))}>-</RoundStepButton>
                                          <RoundStepButton onClick={() => updateInsurancePlan(index, "sumAssured", String(Number(String(plan.sumAssured).replace(/,/g, "")) + 100000))}>+</RoundStepButton>
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  {plan.type !== "ชั่วระยะเวลา" && (
                                    <div className="pt-2">
                                      <div className={`border rounded-2xl transition-all duration-300 ${plan.useSurrender ? "border-slate-200 bg-slate-50/50 p-4" : "border-transparent p-0"}`}>

                                        <label className="flex items-center gap-3 cursor-pointer group/chk select-none w-fit">
                                          <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${plan.useSurrender ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-300"}`}>
                                            {plan.useSurrender && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>}
                                          </div>
                                          <input
                                            type="checkbox"
                                            checked={plan.useSurrender}
                                            onChange={e => updateInsurancePlan(index, "useSurrender", e.target.checked)}
                                            className="hidden"
                                          />
                                          <span className={`text-sm font-bold transition-colors ${plan.useSurrender ? "text-slate-900" : "text-slate-500 group-hover/chk:text-slate-700"}`}>
                                            เวนคืนประกัน
                                          </span>
                                        </label>

                                        {plan.useSurrender && (
                                          <div className="mt-4 space-y-4 animate-in fade-in slide-in-from-top-2">

                                            <div className="space-y-2">
                                              <Label className="text-xs font-bold text-slate-500">รูปแบบมูลค่าเวนคืน</Label>
                                              <div className="flex flex-wrap gap-4">
                                                <label className="flex items-center gap-2 cursor-pointer group/radio">
                                                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${plan.surrenderMode !== 'table' ? "border-blue-600" : "border-slate-300 group-hover/radio:border-blue-400"}`}>
                                                    {plan.surrenderMode !== 'table' && <div className="w-2 h-2 rounded-full bg-blue-600"></div>}
                                                  </div>
                                                  <input
                                                    type="radio"
                                                    checked={plan.surrenderMode !== 'table'}
                                                    onChange={() => updateInsurancePlan(index, "surrenderMode", "single")}
                                                    className="hidden"
                                                  />
                                                  <span className={`text-sm ${plan.surrenderMode !== 'table' ? "text-slate-900 font-medium" : "text-slate-500"}`}>กรอกค่าเดียว</span>
                                                </label>

                                                <label className="flex items-center gap-2 cursor-pointer group/radio">
                                                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${plan.surrenderMode === 'table' ? "border-blue-600" : "border-slate-300 group-hover/radio:border-blue-400"}`}>
                                                    {plan.surrenderMode === 'table' && <div className="w-2 h-2 rounded-full bg-blue-600"></div>}
                                                  </div>
                                                  <input
                                                    type="radio"
                                                    checked={plan.surrenderMode === 'table'}
                                                    onChange={() => updateInsurancePlan(index, "surrenderMode", "table")}
                                                    className="hidden"
                                                  />
                                                  <span className={`text-sm ${plan.surrenderMode === 'table' ? "text-slate-900 font-medium" : "text-slate-500"}`}>กรอกตารางเวนคืน</span>
                                                </label>
                                              </div>
                                            </div>

                                            <div className="space-y-2">
                                              <Label className="text-xs font-bold text-slate-500">อายุที่เวนคืน</Label>
                                              <div className="flex items-center gap-3">
                                                <Input
                                                  className="premium-input bg-white h-11 text-base font-semibold text-slate-800"
                                                  value={plan.surrenderAge}
                                                  onChange={e => updateInsurancePlan(index, "surrenderAge", e.target.value)}
                                                />
                                                <div className="flex gap-2">
                                                  <RoundStepButton onClick={() => updateInsurancePlan(index, "surrenderAge", String(Number(plan.surrenderAge) - 1))}>-</RoundStepButton>
                                                  <RoundStepButton onClick={() => updateInsurancePlan(index, "surrenderAge", String(Number(plan.surrenderAge) + 1))}>+</RoundStepButton>
                                                </div>
                                              </div>
                                            </div>

                                            {plan.surrenderMode !== 'table' && (
                                              <div className="space-y-2 animate-in fade-in slide-in-from-top-1">
                                                <Label className="text-xs font-bold text-slate-500">มูลค่าที่เวนคืน</Label>
                                                <div className="flex items-center gap-3">
                                                  <Input
                                                    className="premium-input bg-white h-11 text-base font-semibold text-slate-800"
                                                    value={plan.surrenderValue}
                                                    onChange={e => updateInsurancePlan(index, "surrenderValue", e.target.value)}
                                                    onBlur={e => updateInsurancePlan(index, "surrenderValue", formatInputDisplay(e.target.value))}
                                                  />
                                                  <div className="flex gap-2">
                                                    <RoundStepButton onClick={() => updateInsurancePlan(index, "surrenderValue", String(Math.max(0, Number(String(plan.surrenderValue).replace(/,/g, "")) - 10000)))}>-</RoundStepButton>
                                                    <RoundStepButton onClick={() => updateInsurancePlan(index, "surrenderValue", String(Number(String(plan.surrenderValue).replace(/,/g, "")) + 10000))}>+</RoundStepButton>
                                                  </div>
                                                </div>
                                              </div>
                                            )}

                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}

                              {/* Pension/Accumulation Extra Fields (Existing Logic kept but styled cleaner if needed, or hidden/embedded) 
                                  For now, strictly following the request image which only showed main fields.
                                  However, logic dictates we validly keep extra fields if needed.
                                  I will keep them in a collapsed section if 'expanded' is true, OR integrate them.
                                  The user image implies a simple view. I will put extra details in an 'expanded' block, 
                                  controlled by the 'Collapse/Expand' button logic implicitly or explicitly.
                                  Since the mockup has a "Collapse" (ย่อ) button, I'll assume the card IS expanded.
                              */}

                              {plan.expanded && (plan.type === "สะสมทรัพย์" || plan.type === "บำนาญ") && (
                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-3 animate-in fade-in slide-in-from-top-1">
                                  {plan.type === "สะสมทรัพย์" && (
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="space-y-1"><Label className="text-slate-500">เงินครบสัญญา</Label><Input className="h-8 text-xs bg-white" value={plan.maturityAmount} onChange={e => updateInsurancePlan(index, "maturityAmount", e.target.value)} onBlur={e => updateInsurancePlan(index, "maturityAmount", formatInputDisplay(e.target.value))} /></div>
                                      <div className="space-y-1"><Label className="text-slate-500">Cash Back (บาท/ปี)</Label><div className="flex gap-2"><Input className="h-8 text-xs flex-1 bg-white" value={plan.cashBackAmount} onChange={e => updateInsurancePlan(index, "cashBackAmount", e.target.value)} /><Input className="h-8 text-xs w-16 bg-white" placeholder="ปี" value={plan.cashBackFrequency} onChange={e => updateInsurancePlan(index, "cashBackFrequency", e.target.value)} /></div></div>
                                    </div>
                                  )}
                                  {plan.type === "บำนาญ" && (
                                    <div className="space-y-3">
                                      <div className="flex gap-4">
                                        <div className="flex-1 space-y-1"><Label className="text-slate-500">ช่วงรับบำนาญ</Label><div className="flex gap-2"><Input className="h-8 text-xs bg-white" value={plan.pensionStartAge} onChange={e => updateInsurancePlan(index, "pensionStartAge", e.target.value)} /><span className="self-center">-</span><Input className="h-8 text-xs bg-white" value={plan.pensionEndAge} onChange={e => updateInsurancePlan(index, "pensionEndAge", e.target.value)} /></div></div>
                                        <div className="flex-1 space-y-1"><Label className="text-slate-500">เงินบำนาญ/ปี</Label><Input className="h-8 text-xs bg-white" value={plan.pensionAmount} onChange={e => updateInsurancePlan(index, "pensionAmount", e.target.value)} onBlur={e => updateInsurancePlan(index, "pensionAmount", formatInputDisplay(e.target.value))} /></div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                            </div>

                            {/* Footer Actions */}
                            <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-100">
                              <button
                                onClick={() => removeInsurancePlan(plan.id)}
                                className="px-4 py-2 bg-red-100 hover:bg-red-200 text-red-600 text-sm font-bold rounded-xl transition-colors"
                              >
                                ลบ
                              </button>

                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => updateInsurancePlan(index, "expanded", !plan.expanded)}
                                  className="px-4 py-2 bg-amber-100 hover:bg-amber-200 text-amber-700 text-sm font-bold rounded-xl transition-colors"
                                >
                                  {plan.expanded ? "ย่อ" : "ขยาย"}
                                </button>
                                <button
                                  onClick={() => toggleTable(plan.id)}
                                  className={`px-4 py-2 text-sm font-bold rounded-xl transition-colors ${openTables[plan.id] ? "bg-slate-800 text-white" : "bg-blue-100 hover:bg-blue-200 text-blue-700"}`}
                                >
                                  {openTables[plan.id] ? "ปิดตาราง" : "ดูตาราง"}
                                </button>
                              </div>
                            </div>

                            {/* Inline Table Section */}
                            {openTables[plan.id] && (
                              <div className="mt-4 pt-4 border-t border-slate-100 animate-in fade-in slide-in-from-top-4">
                                <div className="bg-slate-50/50 rounded-xl border border-slate-200 overflow-hidden">
                                  <div className="px-4 py-3 bg-slate-100/50 border-b border-slate-200 flex justify-between items-center">
                                    <span className="text-xs font-bold text-slate-700">ตารางผลประโยชน์ (Cash Flow & Protection)</span>
                                    <span className="text-[10px] text-slate-400">แสดงถึงอายุ 100 ปี</span>
                                  </div>
                                  <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                                    <table className="w-full text-xs text-left">
                                      <thead className="bg-white sticky top-0 shadow-sm z-10">
                                        <tr>
                                          <th className="px-3 py-2 font-semibold text-slate-600 border-b">อายุ</th>
                                          {plan.surrenderMode === "table" && <th className="px-3 py-2 font-semibold text-slate-600 border-b text-right">เวนคืน</th>}
                                          <th className="px-3 py-2 font-semibold text-slate-600 border-b text-right">รับเงิน</th>
                                          <th className="px-3 py-2 font-semibold text-slate-600 border-b text-right">ทุนประกัน</th>
                                          <th className="px-3 py-2 font-semibold text-slate-600 border-b pl-4">สถานะ</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100 bg-white">
                                        {Array.from({ length: 100 - Number(form.currentAge) + 1 }, (_, i) => Number(form.currentAge) + i).map(age => {
                                          let flow = 0;
                                          let isPension = false;
                                          let isSurrenderYear = false;
                                          let statusText = "";
                                          let rowClass = "hover:bg-slate-50";

                                          const sumAssured = Number(String(plan.sumAssured).replace(/,/g, ""));
                                          const coverageAge = Number(plan.coverageAge);
                                          const surrenderAge = Number(plan.surrenderAge);

                                          // Check Surrender
                                          if (plan.useSurrender && age === surrenderAge && plan.type !== "ชั่วระยะเวลา") {
                                            isSurrenderYear = true;
                                            let sv = Number(String(plan.surrenderValue).replace(/,/g, ""));
                                            if (plan.surrenderMode === "table" && plan.surrenderTableData) {
                                              const row = plan.surrenderTableData.find(d => d.age === age);
                                              if (row) sv = Number(String(row.amount).replace(/,/g, ""));
                                            }
                                            flow += sv;
                                            statusText = "เวนคืนกรมธรรม์";
                                            rowClass = "bg-orange-50 hover:bg-orange-100";
                                          } else if (age <= coverageAge) {
                                            // Active Coverage
                                            statusText = "คุ้มครอง";

                                            // Cash Inflow Logic
                                            if (plan.type === "สะสมทรัพย์") {
                                              const maturity = Number(String(plan.maturityAmount).replace(/,/g, ""));
                                              const cashBack = Number(String(plan.cashBackAmount).replace(/,/g, ""));
                                              const freq = Number(plan.cashBackFrequency) || 1;
                                              const policyYear = age - Number(form.currentAge);

                                              if (age === coverageAge) flow += maturity;
                                              if (policyYear > 0 && policyYear % freq === 0) flow += cashBack;
                                            }

                                            if (plan.type === "บำนาญ") {
                                              if (plan.unequalPension && plan.pensionTiers && plan.pensionTiers.length > 0) {
                                                const tier = plan.pensionTiers.find(t => age >= Number(t.startAge) && age <= Number(t.endAge));
                                                if (tier) {
                                                  flow += Number(String(tier.amount).replace(/,/g, ""));
                                                  isPension = true;
                                                }
                                              } else {
                                                let pensionAmt = Number(String(plan.pensionAmount).replace(/,/g, ""));
                                                if (age >= Number(plan.pensionStartAge) && age <= (Number(plan.pensionEndAge) || 100)) {
                                                  flow += pensionAmt;
                                                  isPension = true;
                                                }
                                              }
                                            }

                                            if (flow > 0) {
                                              statusText = isPension ? "รับบำนาญ" : "รับเงินคืน";
                                              rowClass = "bg-emerald-50 hover:bg-emerald-100";
                                            }
                                          } else {
                                            // Expired
                                            statusText = "จบสัญญา";
                                            rowClass = "text-slate-300 bg-slate-50";
                                          }

                                          // Death Benefit (Simplified for inline view)
                                          let db = (age <= coverageAge && !isSurrenderYear && (age < surrenderAge || !plan.useSurrender)) ? sumAssured : 0;

                                          // Check Death Year
                                          // Check Death Year
                                          const lifeExpectancy = Number(String(form.lifeExpectancy).replace(/,/g, ""));
                                          if (age === lifeExpectancy) {
                                            statusText = "เสียชีวิต (End of Projection)";
                                            rowClass = "bg-red-50 hover:bg-red-100 font-bold";
                                            if (db > 0) flow += db; // Death Benefit payout
                                          }

                                          // If Surrender Mode is Table, allow input
                                          const isTableEdit = plan.surrenderMode === "table" && plan.useSurrender;
                                          const tableVal = plan.surrenderTableData?.find(d => d.age === age)?.amount || "";

                                          return (
                                            <tr key={age} className={`transition-colors border-b last:border-0 ${rowClass}`}>
                                              <td className="px-3 py-2 border-r border-slate-100">{age}</td>

                                              {/* Surrender Table Input Column */}
                                              {plan.surrenderMode === "table" && (
                                                <td className="px-3 py-1 border-r border-slate-100 text-right w-24">
                                                  {isTableEdit ? (
                                                    <input
                                                      className="w-full text-right bg-white border border-slate-200 rounded px-1 py-0.5 text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                                                      placeholder="-"
                                                      value={tableVal}
                                                      onChange={(e) => updateSurrenderTable(index, age, e.target.value)}
                                                      onBlur={(e) => updateSurrenderTable(index, age, formatInputDisplay(e.target.value))}
                                                    />
                                                  ) : (
                                                    <span className="text-slate-300">-</span>
                                                  )}
                                                </td>
                                              )}

                                              <td className={`px-3 py-2 text-right border-r border-slate-100 font-mono ${flow > 0 ? "text-emerald-600 font-bold" : "text-slate-400"}`}>
                                                {flow > 0 ? `+${formatNumber(flow)}` : "-"}
                                              </td>
                                              <td className="px-3 py-2 text-right border-r border-slate-100 font-mono text-slate-600">
                                                {db > 0 ? formatNumber(db) : "-"}
                                              </td>
                                              <td className="px-3 py-2 pl-4 text-[10px] text-slate-500">
                                                {statusText}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                  <div className="bg-slate-50 p-2 text-center border-t border-slate-200">
                                    <span className="text-[10px] text-slate-400">ตารางแสดงกระแสเงินสดตามกรมธรรม์เบื้องต้น</span>
                                  </div>
                                </div>
                              </div>
                            )}

                          </div>
                        ))}
                        {form.insurancePlans.length === 0 && (
                          <div className="flex flex-col items-center justify-center py-12 border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50">
                            <span className="text-slate-400 font-bold mb-2">ยังไม่มีแผนประกัน</span>
                            <Button variant="ghost" className="text-blue-600 bg-blue-50 hover:bg-blue-100" onClick={addInsurancePlan}>+ เพิ่มรายการใหม่</Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {inputStep === 3 && (
                  <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-6">
                        <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">เงินก้อนเกษียณ (บำเหน็จ/กบข.)</Label><div className="flex items-center gap-2"><Input className="premium-input text-lg" value={form.retireFundOther} onChange={handleChange("retireFundOther")} onFocus={handleNumericFocus("retireFundOther")} onBlur={handleNumericBlur("retireFundOther")} /><RoundStepButton onClick={changeBy("retireFundOther", 50000)}>+</RoundStepButton></div></div>
                        <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">รายได้หลังเกษียณ (ต่อเดือน)</Label><div className="flex items-center gap-2"><Input className="premium-input text-lg" value={form.retireMonthlyIncome} onChange={handleChange("retireMonthlyIncome")} onFocus={handleNumericFocus("retireMonthlyIncome")} onBlur={handleNumericBlur("retireMonthlyIncome")} /><RoundStepButton onClick={changeBy("retireMonthlyIncome", 1000)}>+</RoundStepButton></div></div>
                      </div>
                      <div className="space-y-6">
                        <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">ค่าใช้จ่ายที่ต้องการ (ต่อเดือน)</Label><div className="flex items-center gap-2"><Input className="premium-input text-lg font-bold text-indigo-600 bg-indigo-50/50 border-indigo-100" value={form.retireExtraExpense} onChange={handleChange("retireExtraExpense")} onFocus={handleNumericFocus("retireExtraExpense")} onBlur={handleNumericBlur("retireExtraExpense")} /><RoundStepButton onClick={changeBy("retireExtraExpense", 1000)}>+</RoundStepButton></div></div>
                        <div className="space-y-2"><Label className="text-sm font-bold text-slate-700">ผลตอบแทนหลังเกษียณ (%)</Label><div className="flex items-center gap-2"><Input className="premium-input text-lg" value={form.retireReturnAfter} onChange={handleChange("retireReturnAfter")} /><RoundStepButton onClick={changeBy("retireReturnAfter", 0.5)}>+</RoundStepButton></div></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer */}
                <div className="flex items-center justify-between pt-8 mt-8 border-t border-slate-100">
                  {inputStep > 1 ? (<button onClick={() => setInputStep(s => s - 1)} className="premium-button-secondary">ย้อนกลับ</button>) : <div></div>}
                  {inputStep < 3 ? (<button onClick={() => setInputStep(s => s + 1)} className="premium-button-primary">ถัดไป</button>) : (<button onClick={() => { handleSavePlan(); setShowResult(true); }} className="h-12 px-8 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-semibold shadow-lg shadow-emerald-600/20 transition-all duration-300 flex items-center gap-2 hover:scale-[1.02]">คำนวณแผน</button>)}
                </div>
              </div>
            </div>
          </div>
        </div>



        {/* RIGHT PANEL: RESULTS */}
        <main className={`flex-1 min-w-0 overflow-y-auto bg-muted/20 text-foreground relative scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent ${!showResult ? "hidden" : "block animate-in fade-in zoom-in-95 duration-700"}`}>
          {!showResult ? null : (
            <div className="relative p-6 lg:p-10 max-w-[1600px] mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">

              {/* Print Summary Section (Professional Report Style) */}
              <div className="hidden print:block mb-4 font-sans">
                {/* Header */}
                <div className="border-b-2 border-slate-900 pb-2 mb-4 flex justify-between items-end">
                  <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">แผนเกษียณอายุส่วนบุคคล</h1>
                    <p className="text-sm text-slate-600 mt-1">รายงานวิเคราะห์และวางแผนการเงินฉบับสมบูรณ์</p>
                  </div>
                  <div className="text-right text-sm text-slate-500">
                    <p>จัดทำสำหรับ: <span className="font-semibold text-slate-900">{user?.name || "ผู้ใช้งาน"}</span></p>
                    <p>วันที่: {new Date().toLocaleDateString("th-TH", { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  </div>
                </div>

                {/* Executive Summary */}
                <div className="mb-4 break-inside-avoid">
                  <h2 className="text-lg font-bold text-slate-800 border-b border-slate-300 pb-1 mb-2 uppercase tracking-wider">บทสรุปผู้บริหาร</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-3 rounded-sm border border-slate-100">
                      <h3 className="font-semibold text-slate-700 mb-1 text-sm">ข้อมูลส่วนตัว</h3>
                      <div className="grid grid-cols-2 gap-y-1 text-sm">
                        <span className="text-slate-500">อายุปัจจุบัน:</span>
                        <span className="font-medium">{form.currentAge} ปี</span>
                        <span className="text-slate-500">เกษียณอายุ:</span>
                        <span className="font-medium">{form.retireAge} ปี</span>
                        <span className="text-slate-500">อายุขัยคาดการณ์:</span>
                        <span className="font-medium">{form.lifeExpectancy} ปี</span>
                      </div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-sm border border-slate-100">
                      <h3 className="font-semibold text-slate-700 mb-1 text-sm">สุขภาพทางการเงิน</h3>
                      <div className="grid grid-cols-2 gap-y-1 text-sm">
                        <span className="text-slate-500">สถานะ:</span>
                        <span className={`font-bold ${result.status === 'enough' ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {result.status === 'enough' ? 'เพียงพอ' : 'ต้องปรับปรุง'}
                        </span>
                        <span className="text-slate-500">เงินออมคาดการณ์:</span>
                        <span className="font-medium">฿{formatNumber(result.projectedFund)}</span>
                        <span className="text-slate-500">เป้าหมายเงินออม:</span>
                        <span className="font-medium">฿{formatNumber(result.targetFund)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Insurance Portfolio */}
                {form.insurancePlans.length > 0 && (
                  <div className="mb-4 break-inside-avoid">
                    <h2 className="text-lg font-bold text-slate-800 border-b border-slate-300 pb-1 mb-2 uppercase tracking-wider">พอร์ตโฟลิโอประกันชีวิต</h2>
                    <div className="overflow-hidden border border-slate-200 rounded-sm">
                      <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50">
                          <tr>
                            <th scope="col" className="px-4 py-2 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">ชื่อแผน</th>
                            <th scope="col" className="px-4 py-2 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">ประเภท</th>
                            <th scope="col" className="px-4 py-2 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">คุ้มครองถึง</th>
                            <th scope="col" className="px-4 py-2 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">ทุนประกัน</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                          {form.insurancePlans.filter(p => p.active).map((plan, idx) => (
                            <tr key={idx}>
                              <td className="px-4 py-2 whitespace-nowrap text-sm font-medium text-slate-900">{plan.planName}</td>
                              <td className="px-4 py-2 whitespace-nowrap text-sm text-slate-500">{plan.type}</td>
                              <td className="px-4 py-2 whitespace-nowrap text-sm text-slate-500 text-right">{plan.coverageAge}</td>
                              <td className="px-4 py-2 whitespace-nowrap text-sm text-slate-900 text-right font-medium">฿{formatNumber(plan.sumAssured)}</td>
                            </tr>
                          ))}
                          <tr className="bg-slate-50 font-bold">
                            <td colSpan={3} className="px-4 py-2 text-right text-sm text-slate-700">ทุนประกันรวมทั้งหมด</td>
                            <td className="px-4 py-2 text-right text-sm text-orange-600">
                              ฿{formatNumber(Math.max(...(projectionChart.data.datasets.find(d => d.label === "ทุนประกัน")?.data as number[] || [0])))}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="mb-2 break-inside-avoid">
                  <h2 className="text-xl font-bold text-slate-800 border-b border-slate-200 pb-2 mb-4 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-2 h-8 bg-indigo-600 rounded-full"></span>
                    สรุปผลการวางแผน
                  </h2>
                </div>
              </div>

              {/* [SECTION 1] DASHBOARD HEADER & HERO */}
              <div className="space-y-10 print:hidden font-sans">
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 px-2">
                  <div className="space-y-2">
                    <h1 className="text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">สรุปผลลัพธ์ทางการเงิน</h1>
                    <p className="text-slate-500 text-lg font-medium">ภาพรวมอนาคตของคุณแบบเจาะลึก</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button variant="outline" onClick={handlePrint} className="h-11 rounded-full px-6 border-slate-200 hover:bg-slate-50 text-slate-700 font-medium">
                      พิมพ์รายงาน
                    </Button>
                    <Button onClick={() => setShowResult(false)} className="h-11 rounded-full px-8 bg-slate-900 hover:bg-slate-800 text-white shadow-lg shadow-slate-200 font-medium transition-transform active:scale-95">
                      ปรับปรุงแผน
                    </Button>
                  </div>
                </div>

                {/* Hero Status Section */}
                <div className={`relative overflow-hidden rounded-[2.5rem] p-8 lg:p-12 shadow-2xl transition-colors duration-500 ${result.status === 'enough' ? 'bg-[#065f46]' : 'bg-[#1e293b]'}`}>
                  {/* Background Effects */}
                  <div className={`absolute top-0 right-0 w-[600px] h-[600px] rounded-full blur-[120px] -mr-20 -mt-20 opacity-30 pointer-events-none mix-blend-screen ${result.status === 'enough' ? 'bg-emerald-400' : 'bg-rose-500'}`}></div>

                  <div className="relative z-10 grid grid-cols-1 xl:grid-cols-2 gap-12 xl:gap-16 items-center">
                    {/* Left: Main Status Message */}
                    <div className="space-y-6">
                      <div className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-sm font-bold uppercase tracking-wider backdrop-blur-md border ${result.status === 'enough' ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-100' : 'bg-rose-500/20 border-rose-400/30 text-rose-100'}`}>
                        <span className={`w-2 h-2 rounded-full ${result.status === 'enough' ? 'bg-emerald-400' : 'bg-rose-500'} animate-pulse`}></span>
                        {result.status === 'enough' ? 'สถานะ: เป็นไปตามแผน' : 'สถานะ: ต้องปรับปรุง'}
                      </div>

                      <div className="space-y-4">
                        <h2 className="text-4xl lg:text-6xl font-bold text-white leading-tight">
                          {result.status === 'enough' ? 'แผนการเงินมั่นคง' : 'เงินออมยังไม่พอ'}
                          <span className={`block text-2xl lg:text-3xl mt-2 font-medium ${result.status === 'enough' ? 'text-emerald-100' : 'text-rose-100'}`}>
                            {result.status === 'enough' ? 'พร้อมเกษียณอย่างสบาย' : 'ต้องวางแผนอุดรอยรั่ว'}
                          </span>
                        </h2>
                        <p className="text-lg text-white/80 font-normal leading-relaxed max-w-lg">
                          {result.status === 'enough'
                            ? "ยินดีด้วย! สินทรัพย์ของคุณเพียงพอสำหรับใช้จ่ายตามไลฟ์สไตล์ที่หวังไว้ตลอดช่วงเกษียณ"
                            : `คุณมีส่วนต่างที่ต้องเตรียมเพิ่มอีก ${formatNumber(Math.abs(result.gap))} บาท เพื่อให้ครอบคลุมค่าใช้จ่ายทั้งหมด`}
                        </p>
                      </div>
                    </div>

                    {/* Right: Stats Card - Stacked Layout for Clarity */}
                    <div className="bg-white/10 backdrop-blur-xl rounded-[2rem] p-8 border border-white/10 shadow-inner">
                      <div className="space-y-6">
                        {/* Row 1: Projected */}
                        <div className="flex flex-col gap-1">
                          <span className="text-sm font-bold text-white/60 uppercase tracking-widest">เงินออมที่คาดว่าจะมี (Projected)</span>
                          <span className="text-4xl lg:text-5xl font-bold text-white tracking-tight break-all font-mono">
                            ฿{formatNumber2(result.projectedFund, 0)}
                          </span>
                        </div>

                        {/* Row 2: Target */}
                        <div className="flex flex-col gap-1 pb-6 border-b border-white/10">
                          <span className="text-sm font-bold text-white/60 uppercase tracking-widest">เป้าหมายที่ต้องมี (Target)</span>
                          <span className="text-4xl lg:text-5xl font-bold text-white/50 tracking-tight break-all font-mono">
                            ฿{formatNumber2(result.targetFund, 0)}
                          </span>
                        </div>


                      </div>
                    </div>
                  </div>
                </div>

                {/* Key Metrics Grid - Balanced Size */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 px-2">
                  <div className={`p-6 rounded-[1.5rem] border border-slate-200 shadow-sm hover:shadow-md transition-all bg-white`}>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">ส่วนต่าง (Gap)</div>
                    <div className={`text-3xl font-bold tracking-tight mb-2 ${result.gap >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {formatNumber2(Math.abs(result.gap), 0)}
                      {result.gap < 0 && <span className="text-xl ml-1">-</span>}
                    </div>
                    <div className="flex items-center justify-between mt-4">
                      <span className="text-xs font-medium text-slate-500">บาท</span>
                      <span className="text-[10px] bg-slate-100 px-2 py-1 rounded-md text-slate-500 font-bold">{result.gap >= 0 ? "เงินเหลือใช้" : "ขาดอีก"}</span>
                    </div>
                  </div>

                  <div className={`p-6 rounded-[1.5rem] border border-slate-200 shadow-sm hover:shadow-md transition-all bg-white`}>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">รายจ่ายเกษียณ (FV)</div>
                    <div className={`text-3xl font-bold tracking-tight mb-2 text-slate-900`}>
                      {formatNumber2(Math.abs(result.fvExpenseMonthly), 0)}
                    </div>
                    <div className="flex items-center justify-between mt-4">
                      <span className="text-xs font-medium text-slate-500">บาท/เดือน</span>
                      <span className="text-[10px] bg-slate-100 px-2 py-1 rounded-md text-slate-500 font-bold">เงินเฟ้อ {form.inflation}%</span>
                    </div>
                  </div>

                  {/* Plan Status Card (New) */}
                  < div className={`p-6 rounded-[1.5rem] border border-slate-200 shadow-sm hover:shadow-md transition-all bg-white relative overflow-hidden pl-8`}>
                    <div className={`absolute left-0 top-0 bottom-0 w-2 ${result.status === 'enough' ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                    <div className="flex justify-between items-start mb-2">
                      <div className="text-xs font-bold text-slate-900 uppercase tracking-wider">สถานะแผน</div>
                      {result.status === 'enough' ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-500"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-rose-500"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6" /><polyline points="17 18 23 18 23 12" /></svg>
                      )}
                    </div>
                    <div className={`text-3xl font-bold tracking-tight mb-2 ${result.status === 'enough' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {result.status === 'enough' ? 'เพียงพอ' : 'ปรับปรุง'}
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">{result.status === 'enough' ? 'แผนการออมเพียงพอสำหรับเกษียณ' : 'แผนการออมยังไม่ครอบคลุมเป้าหมาย'}</p>
                      <p className={`text-xs font-bold ${result.status === 'enough' ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {result.status === 'enough' ? 'อิสรภาพทางการเงิน' : 'เสี่ยงขาดสภาพคล่อง'}
                      </p>
                    </div>
                  </div>

                  <div className={`p-6 rounded-[1.5rem] border border-slate-200 shadow-sm hover:shadow-md transition-all bg-white`}>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">เงินตั้งต้น</div>
                    <div className={`text-3xl font-bold tracking-tight mb-2 text-slate-700`}>
                      {formatNumber2(Math.abs(parseInputValue(form.currentSavings)), 0)}
                    </div>
                    <div className="flex items-center justify-between mt-4">
                      <span className="text-xs font-medium text-slate-500">บาท</span>
                      <span className="text-[10px] bg-slate-100 px-2 py-1 rounded-md text-slate-500 font-bold">ปัจจุบัน</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* [SECTION 2] WEALTH TRAJECTORY */}
              <div className="space-y-6">
                <div className="bg-white rounded-[2rem] p-6 lg:p-10 shadow-sm border border-slate-100 relative overflow-hidden">
                  <h3 className="text-lg font-bold text-slate-700 mb-8 pl-2">เปรียบเทียบการเติบโตของทรัพย์สิน vs เป้าหมายที่ต้องมีในแต่ละปี</h3>

                  <div className="h-[450px] w-full relative z-10">
                    <Line data={{
                      ...projectionChart.data,
                      datasets: projectionChart.data.datasets.map(d => ({
                        ...d,
                        pointRadius: 0,
                        pointHoverRadius: 6,
                        pointHoverBorderWidth: 4,
                      }))
                    }} options={{
                      ...projectionChart.options,
                      maintainAspectRatio: false,
                      layout: { padding: { top: 20, bottom: 0, left: 10, right: 10 } },
                      scales: {
                        x: { ...projectionChart.options.scales?.x, grid: { display: false }, ticks: { font: { size: 11, family: 'Inter' }, color: '#94a3b8', maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } },
                        y: { ...projectionChart.options.scales?.y, grid: { color: '#f8fafc', borderDash: [4, 4], drawBorder: false }, border: { display: false }, ticks: { font: { size: 11, family: 'Inter' }, color: '#94a3b8', padding: 10 } }
                      },
                      plugins: {
                        legend: { display: false },
                        tooltip: {
                          backgroundColor: '#ffffff',
                          titleColor: '#0f172a',
                          bodyColor: '#334155',
                          borderColor: '#e2e8f0',
                          borderWidth: 1,
                          padding: 12,
                          titleFont: { size: 14, weight: 'bold' },
                          bodyFont: { size: 13 },
                          cornerRadius: 8,
                          displayColors: true,
                          boxPadding: 4,
                          usePointStyle: true,
                          shadowOffsetX: 0,
                          shadowOffsetY: 4,
                          shadowBlur: 10,
                          shadowColor: 'rgba(0,0,0,0.1)'
                        }
                      }
                    }} />
                  </div>

                  {/* Custom Legend */}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-6 pt-4 relative">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-default">
                      <span className="w-3 h-3 rounded-full bg-[#0F9D58]"></span> เงินออม
                    </div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-default">
                      <span className="w-3 h-3 rounded-full bg-blue-500"></span> เป้าหมาย
                    </div>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-500 cursor-pointer hover:text-slate-800 transition-colors select-none">
                      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${showSumAssured ? 'bg-amber-500 border-amber-500' : 'bg-white border-slate-300'}`}>
                        {showSumAssured && <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="text-white"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                      </div>
                      <input type="checkbox" checked={showSumAssured} onChange={(e) => setShowSumAssured(e.target.checked)} className="hidden" />
                      <span>รวมทุนประกัน</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-500 cursor-pointer hover:text-slate-800 transition-colors select-none">
                      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${showActualSavings ? 'bg-blue-700 border-blue-700' : 'bg-white border-slate-300'}`}>
                        {showActualSavings && <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="text-white"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                      </div>
                      <input type="checkbox" checked={showActualSavings} onChange={(e) => setShowActualSavings(e.target.checked)} className="hidden" />
                      <span>เงินออมจริง</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* [SECTION 3] INTELLIGENT ANALYSIS */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 print:hidden">

                {/* Card 3.1: Asset Allocation (Smart Portfolio) */}
                <div className="bg-white rounded-[3rem] p-10 lg:p-14 border border-slate-100 shadow-xl shadow-slate-200/50 flex flex-col justify-between relative overflow-hidden group hover:shadow-2xl transition-shadow duration-300">
                  <div className="relative z-10">
                    <div className="flex items-start justify-between mb-8">
                      <div>

                        <div className="flex items-center gap-4 mb-2">
                          <div className="p-3 bg-slate-100 rounded-2xl text-slate-600">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83" /><path d="M22 12A10 10 0 0 0 12 2v10z" /></svg>
                          </div>
                          <h3 className="text-2xl font-bold text-slate-900 leading-tight">คำแนะนำการจัดพอร์ต <br /><span className="text-slate-500 text-lg font-medium">(แบบคร่าวๆ)</span></h3>
                        </div>
                        <p className="text-slate-400 text-sm font-medium pl-1">Based on Age: {inputs.currentAge} Years</p>
                      </div>
                      <div className="px-3 py-1 bg-slate-50 border border-slate-100 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        RULE OF 100
                      </div>
                    </div>

                    <div className="space-y-10">
                      {/* Equity */}
                      <div className="space-y-4">
                        <div className="flex justify-between text-xl font-bold">
                          <span className="text-slate-700 flex items-center gap-3"><span className="w-3 h-3 rounded-full bg-indigo-500"></span> หุ้น / กองทุนหุ้น (Equity)</span>
                          <span className="text-indigo-600">{100 - inputs.currentAge}%</span>
                        </div>
                        <div className="h-6 w-full bg-slate-100 rounded-full overflow-hidden p-1.5">
                          <div className="h-full bg-indigo-500 rounded-full shadow-sm" style={{ width: `${100 - inputs.currentAge}%` }}></div>
                        </div>
                        <p className="text-sm text-slate-400 pl-6">สินทรัพย์เสี่ยงสูง ผลตอบแทนสูงในระยะยาว</p>
                      </div>

                      {/* Fixed Income & Cash */}
                      <div className="grid grid-cols-2 gap-10">
                        <div className="space-y-4">
                          <div className="flex justify-between text-lg font-bold">
                            <span className="text-slate-600 flex items-center gap-3"><span className="w-3 h-3 rounded-full bg-emerald-500"></span> ตราสารหนี้</span>
                            <span className="text-emerald-600">{Math.floor((inputs.currentAge) * 0.8)}%</span>
                          </div>
                          <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.floor((inputs.currentAge) * 0.8)}%` }}></div>
                          </div>
                        </div>
                        <div className="space-y-4">
                          <div className="flex justify-between text-lg font-bold">
                            <span className="text-slate-600 flex items-center gap-3"><span className="w-3 h-3 rounded-full bg-amber-400"></span> เงินสด/ทอง</span>
                            <span className="text-amber-500">{inputs.currentAge - Math.floor((inputs.currentAge) * 0.8)}%</span>
                          </div>
                          <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-amber-400 rounded-full" style={{ width: `${inputs.currentAge - Math.floor((inputs.currentAge) * 0.8)}%` }}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-12 pt-8 border-t border-slate-50 relative z-10">
                    <p className="text-sm text-slate-400 text-center leading-relaxed font-medium">
                      หมายเหตุ: เป็นคำแนะนำทั่วไปเท่านั้น ควรปรึกษาที่ปรึกษาทางการเงินสำหรับคำแนะนำเฉพาะบุคคล
                    </p>
                  </div>
                </div>

                {/* Card 3.2: Monte Carlo (Confidence) */}
                <div className="bg-[#0f172a] rounded-[3rem] p-10 lg:p-14 border border-slate-800 shadow-2xl flex flex-col justify-between group relative overflow-hidden text-white">
                  {/* Background decoration */}
                  <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600 rounded-full blur-[120px] -mr-24 -mt-24 opacity-20 pointer-events-none group-hover:opacity-30 transition-opacity duration-700"></div>

                  <div className="relative z-10">
                    <div className="flex items-start justify-between mb-8">
                      <div>
                        <div className="flex items-center gap-4 mb-3">
                          <div className="p-3 bg-white/10 rounded-2xl text-blue-300">
                            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" /><path d="M8.5 8.5v.01" /><path d="M16 15.5v.01" /><path d="M12 12v.01" /><path d="M8.5 15.5v.01" /><path d="M15.5 8.5v.01" /></svg>
                          </div>
                          <h3 className="text-3xl font-bold text-white">Monte Carlo Simulation</h3>
                        </div>
                        <p className="text-rose-400 text-lg font-medium pl-2">การจำลอง 5 ครั้ง ที่ความผันผวน 6%</p>
                      </div>
                      <button onClick={() => setShowMonteCarloDetails(true)} className="w-10 h-10 flex items-center justify-center bg-white/5 hover:bg-white/20 rounded-full transition-colors text-slate-400 hover:text-white">
                        <InfoIcon className="w-6 h-6" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center justify-center py-6">
                      <div className="relative w-64 h-64">
                        {/* Circle Background */}
                        <div className="absolute inset-0">
                          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 160 160">
                            <circle cx="80" cy="80" r="70" stroke="#1e293b" strokeWidth="16" fill="transparent" />
                            <circle cx="80" cy="80" r="70" stroke="#f43f5e" strokeWidth="16" fill="transparent"
                              strokeDasharray={440}
                              strokeDashoffset={440 - (440 * mcResult.probability)}
                              strokeLinecap="round"
                              className="transition-all duration-1000 ease-out"
                            />
                          </svg>
                        </div>

                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-6xl font-bold tracking-tighter text-white">{formatNumber2(mcResult.probability * 100, 0)}%</span>
                          <span className="text-sm uppercase font-bold tracking-widest text-slate-500 mt-2">CHANCE</span>
                        </div>
                      </div>

                      <div className="text-center mt-8 space-y-2">
                        <h4 className="text-3xl font-bold text-white">ความน่าจะเป็นเงินพอ: {formatNumber2(mcResult.probability * 100, 0)}%</h4>
                        <div className="text-lg text-slate-400 font-medium">
                          มิดเดียนผลลัพธ์: <span className="text-emerald-400 font-mono">฿{formatNumber(mcResult.p50)}</span>
                        </div>
                      </div>

                      <div className="mt-8 flex gap-4 justify-center">
                        <div className="px-5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-400 uppercase tracking-wider hover:bg-white/10 transition-colors">ฟีเจอร์พรีเมียม</div>
                        <div className="px-5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-400 uppercase tracking-wider hover:bg-white/10 transition-colors">ทดสอบความเครียด</div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* [SECTION 4] FAMILY ECOSYSTEM / SUMMARY */}
              {familyMembers.length > 1 && (
                <div className="bg-slate-50/50 rounded-[3rem] p-8 lg:p-14 border border-slate-100 mt-12 print:shadow-none print:border-0 print:bg-white relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-white to-transparent pointer-events-none"></div>

                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
                    <div className="flex items-center gap-5">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold text-slate-900 tracking-tight">Family Ecosystem</h3>
                        <p className="text-slate-500 text-sm font-medium">ภาพรวมสถานะการเงินของสมาชิกทั้งหมด {familyMembers.length} คน</p>
                      </div>
                    </div>

                    <Button variant="outline" onClick={() => setShowFamilySummaryModal(true)} className="rounded-full px-6 border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-sm font-medium">
                      ดูรายงานฉบับเต็ม
                    </Button>
                  </div>

                  <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-8">
                    {/* 4.1 Aggregate Stats (Left Column - 4 cols) */}
                    <div className="xl:col-span-4 space-y-6">
                      {/* Total Wealth Card */}
                      <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100 flex flex-col justify-between h-auto min-h-[240px] relative overflow-hidden group hover:shadow-md transition-all">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">ความมั่งคั่งรวม (Projected)</p>
                          <h4 className="text-4xl lg:text-5xl font-bold text-slate-900 tracking-tighter -ml-1">
                            ฿{formatNumber2(getFamilySummary().totalProjected, 0)}
                          </h4>
                        </div>

                        <div className="space-y-6">
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">เป้าหมายรวม (Target)</p>
                            <div className="text-lg font-semibold text-slate-600">฿{formatNumber2(getFamilySummary().totalTarget, 0)}</div>
                          </div>

                          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border ${getFamilySummary().totalGap >= 0 ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-rose-50 border-rose-100 text-rose-700"}`}>
                            <span className={`w-2 h-2 rounded-full ${getFamilySummary().totalGap >= 0 ? "bg-emerald-500" : "bg-rose-500"}`}></span>
                            {getFamilySummary().totalGap >= 0 ? "เงินเหลือ" : "ขาดอีก"}
                            <span className="ml-1 opacity-80">{getFamilySummary().totalGap >= 0 ? "+" : "-"}{formatNumber2(Math.abs(getFamilySummary().totalGap), 0)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Monthly Power Card */}
                      <div className="bg-[#3730a3] p-8 rounded-[2rem] shadow-xl shadow-indigo-900/20 text-white relative overflow-hidden flex flex-col justify-between h-auto min-h-[240px]">
                        {/* Decor */}
                        <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-500 rounded-full blur-[60px] -mr-16 -mt-16 opacity-40"></div>

                        <div className="relative z-10">
                          <div className="flex justify-between items-start mb-10">
                            <div>
                              <p className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest mb-1">พลังการออมรายเดือน (Monthly Power)</p>
                              <div className="flex items-end gap-1">
                                <span className="text-3xl font-semibold tracking-tight">฿{formatNumber(getFamilySummary().totalMonthlySavingsCurrent)}</span>
                                <span className="text-xs text-indigo-300 mb-1.5 font-medium">/เดือน</span>
                              </div>
                            </div>
                            <div className="p-2 bg-white/10 rounded-lg text-indigo-200">
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex justify-between text-[10px] uppercase font-bold tracking-wider text-indigo-300">
                              <span>ประสิทธิภาพการออม</span>
                              <span>{((getFamilySummary().totalMonthlySavingsCurrent / (getFamilySummary().totalMonthlyNeeded || 1)) * 100).toFixed(0)}%</span>
                            </div>
                            <div className="h-1.5 bg-indigo-900/50 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full ${getFamilySummary().totalMonthlySavingsCurrent >= getFamilySummary().totalMonthlyNeeded ? "bg-emerald-400" : "bg-amber-400"}`} style={{ width: `${Math.min(100, (getFamilySummary().totalMonthlySavingsCurrent / (getFamilySummary().totalMonthlyNeeded || 1)) * 100)}%` }}></div>
                            </div>
                            <p className="text-[10px] mt-2 text-indigo-300 opacity-80 leading-relaxed">
                              {getFamilySummary().totalMonthlySavingsCurrent >= getFamilySummary().totalMonthlyNeeded
                                ? "เยี่ยมมาก! การออมของทีมเป็นไปตามเป้าหมาย"
                                : "ทีมควรเพิ่มการออมรายเดือนอีกนิด"}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 4.2 Member Grid (Right Column - 8 cols) */}
                    <div className="xl:col-span-8">
                      <h4 className="font-bold text-slate-900 mb-6 px-2 flex items-center gap-3">
                        <span className="bg-white border border-slate-200 text-slate-500 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider shadow-sm">Based on Plans</span>
                        วิเคราะห์รายบุคคล (Member Analysis)
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {familyMembers.map((m) => {
                          const isCurrent = String(m.id) === String(currentMemberId);
                          const mInputs = buildRetirementInputs({
                            form: isCurrent ? form : m.form,
                            gender: isCurrent ? gender : m.gender,
                            savingMode: isCurrent ? savingMode : m.savingMode,
                            returnMode: isCurrent ? returnMode : m.returnMode,
                            allocations: isCurrent ? allocations : m.allocations
                          });
                          const mRes = calculateRetirement(mInputs);
                          const isGood = mRes.status === "enough";
                          const progress = Math.min(100, (mRes.projectedFund / (mRes.targetFund || 1)) * 100);

                          // Translation map
                          const relationMap: Record<string, string> = {
                            self: "ตนเอง", spouse: "คู่สมรส", child: "บุตร", father: "บิดา", mother: "มารดา", relative: "ญาติ"
                          };
                          const relationLabel = relationMap[m.relation || "self"] || m.relation;

                          return (
                            <div key={m.id} onClick={() => handleSwitchMember(m.id)} className={`group relative bg-white rounded-[1.5rem] p-6 border transition-all duration-300 cursor-pointer hover:shadow-xl hover:-translate-y-1 ${isCurrent ? "border-indigo-500 ring-2 ring-indigo-500/20 z-10" : "border-slate-100 hover:border-slate-200"}`}>
                              <div className="flex justify-between items-start mb-6">
                                <div className="flex items-center gap-4">
                                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-bold shadow-sm transition-transform group-hover:scale-110 ${isCurrent ? "bg-indigo-600 text-white" : "bg-slate-50 text-slate-500"}`}>
                                    {m.name.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <h5 className={`font-bold text-base ${isCurrent ? "text-indigo-900" : "text-slate-900"}`}>
                                      {m.name} {isCurrent && <span className="text-[10px] bg-indigo-50 border border-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded ml-1 align-top">YOU</span>}
                                    </h5>
                                    <p className="text-[10px] text-slate-500 font-medium">{relationLabel} • อายุ {mInputs.currentAge}</p>
                                  </div>
                                </div>
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm ${isGood ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
                                  {isGood ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                                  ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                  )}
                                </div>
                              </div>

                              <div className="space-y-4">
                                <div className="flex justify-between items-end">
                                  <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">ความมั่งคั่ง (Wealth)</p>
                                    <p className="text-xl font-bold text-slate-900 tracking-tight">฿{formatNumber2(mRes.projectedFund, 0)}</p>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">เป้าหมาย (Target)</p>
                                    <p className={`text-base font-bold ${isGood ? "text-emerald-600" : "text-rose-600"}`}>฿{formatNumber2(mRes.targetFund, 0)}</p>
                                  </div>
                                </div>

                                <div className="space-y-1.5">
                                  <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    <span>ความคืบหน้า</span>
                                    <span>{progress.toFixed(0)}%</span>
                                  </div>
                                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div className={`h-full rounded-full transition-all duration-500 ${isGood ? "bg-emerald-400" : "bg-rose-500"}`} style={{ width: `${progress}%` }}></div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}


              {/* insurance table modal */}
              {
                showInsuranceTable && (
                  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40">
                    <div className="max-h-[80vh] w-[90vw] max-w-3xl overflow-hidden rounded-lg bg-white shadow-lg">
                      <div className="flex items-center justify-between border-b px-4 py-3">
                        <h3 className="font-bold text-slate-800 text-sm">โปรดตรวจสอบรายละเอียดของแผนประกัน และความถูกต้อง</h3>
                        <Button variant="ghost" className="h-7 w-7 p-0 text-slate-500" type="button" onClick={() => setShowInsuranceTable(false)}>✕</Button>
                      </div>
                      <div className="max-h-[60vh] overflow-auto px-4 pb-4">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-100">
                              <th className="border border-slate-200 px-2 py-2 text-left w-[10%]">อายุ</th>
                              {form.selectedPlanId && form.insurancePlans.find(p => p.id === form.selectedPlanId)?.surrenderMode === "table" && (
                                <th className="border border-slate-200 px-2 py-2 text-right w-[20%] text-blue-600">เวนคืน (บาท)</th>
                              )}
                              <th className="border border-slate-200 px-2 py-2 text-right w-[25%]">กระแสเงินสดไหลเข้า</th>
                              <th className="border border-slate-200 px-2 py-2 text-right w-[25%]">ผลประโยชน์เมื่อเสียชีวิต</th>
                              <th className="border border-slate-200 px-2 py-2 pl-4 text-left w-[20%]">สถานะ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Array.from({ length: 100 - Number(form.currentAge) + 1 }, (_, i) => Number(form.currentAge) + i).map(age => {
                              let totalCashInflow = 0;
                              let totalDeathBenefit = 0;
                              let statusText = "";
                              let isSurrenderYear = false;
                              let isAfterSurrenderAll = true; // If all plans are surrendered/ended
                              let hasActiveCoverage = false;
                              let isPensionYear = false;

                              // Strict Isolation: ONLY use selectedPlanId if present.
                              const targetPlans = form.selectedPlanId
                                ? form.insurancePlans.filter(p => p.id === form.selectedPlanId)
                                : form.insurancePlans.filter(p => p.active);

                              targetPlans.forEach(plan => {
                                const sumAssured = Number(String(plan.sumAssured).replace(/,/g, ""));
                                const coverageAge = Number(plan.coverageAge);
                                const surrenderAge = Number(plan.surrenderAge);
                                const useSurrender = plan.useSurrender && plan.type !== "ชั่วระยะเวลา";
                                const planIsSurrenderYear = useSurrender && age === surrenderAge;
                                const planIsAfterSurrender = useSurrender && age > surrenderAge;
                                const planIsWithinCoverage = age <= coverageAge;

                                if (!planIsAfterSurrender && planIsWithinCoverage) {
                                  isAfterSurrenderAll = false;
                                  hasActiveCoverage = true;
                                }

                                // Pre-calculate Accumulated Pension for Annuity to check for depletion
                                let accumulatedPension = 0;
                                let initialDB = sumAssured;
                                let isDepleted = false;

                                if (plan.type === "บำนาญ") {
                                  const dbPre = Number(String(plan.deathBenefitPrePension).replace(/,/g, ""));
                                  if (dbPre > 0) initialDB = dbPre;

                                  let startAge = Number(plan.pensionStartAge);
                                  if (plan.unequalPension && plan.pensionTiers?.length > 0) {
                                    const minTierStart = Math.min(...plan.pensionTiers.map(t => Number(t.startAge)));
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
                                  }

                                  // Check if depleted (Past Pension >= Initial DB)
                                  if (accumulatedPension >= initialDB) {
                                    isDepleted = true;
                                  }
                                }

                                // Cash Inflow Calculation
                                let flow = 0;
                                let isPension = false;

                                if (planIsSurrenderYear) {
                                  let sv = Number(String(plan.surrenderValue).replace(/,/g, ""));
                                  if (plan.surrenderMode === "table" && plan.surrenderTableData) {
                                    const row = plan.surrenderTableData.find(d => d.age === age);
                                    if (row) sv = Number(String(row.amount).replace(/,/g, ""));
                                  }
                                  flow += sv;
                                  isSurrenderYear = true;
                                } else if (!planIsAfterSurrender && planIsWithinCoverage) {
                                  // Endowment
                                  if (plan.type === "สะสมทรัพย์") {
                                    const maturity = Number(String(plan.maturityAmount).replace(/,/g, ""));
                                    const cashBack = Number(String(plan.cashBackAmount).replace(/,/g, ""));
                                    const freq = Number(plan.cashBackFrequency) || 1;
                                    const policyYear = age - Number(form.currentAge);

                                    if (age === coverageAge) flow += maturity;
                                    if (policyYear > 0 && policyYear % freq === 0) flow += cashBack;
                                  }
                                  // Annuity
                                  if (plan.type === "บำนาญ") {
                                    // If depleted, NO FLOW
                                    if (!isDepleted) {
                                      if (plan.unequalPension && plan.pensionTiers && plan.pensionTiers.length > 0) {
                                        for (const tier of plan.pensionTiers) {
                                          if (age >= Number(tier.startAge) && age <= Number(tier.endAge)) {
                                            flow += Number(String(tier.amount).replace(/,/g, ""));
                                            isPension = true;
                                          }
                                        }
                                      } else {
                                        let pensionAmt = Number(String(plan.pensionAmount).replace(/,/g, ""));
                                        if (Number(plan.pensionPercent) > 0) {
                                          pensionAmt = (sumAssured * Number(plan.pensionPercent)) / 100;
                                        }
                                        if (age >= Number(plan.pensionStartAge) && age <= (Number(plan.pensionEndAge) || 100)) {
                                          flow += pensionAmt;
                                          isPension = true;
                                        }
                                      }
                                    }
                                  }
                                }

                                totalCashInflow += flow;
                                if (isPension) isPensionYear = true;

                                // Death Benefit Calculation
                                let currentDB = 0; // Start with 0 for this plan

                                if (!planIsAfterSurrender && planIsWithinCoverage) {
                                  currentDB = sumAssured; // Base DB

                                  // Annuity Logic: Reduced by accumulated pension
                                  if (plan.type === "บำนาญ") {
                                    const dbPre = Number(String(plan.deathBenefitPrePension).replace(/,/g, ""));
                                    if (dbPre > 0) currentDB = dbPre;

                                    // Calculate accumulated pension
                                    let accumulatedPension = 0;
                                    let startAge = Number(plan.pensionStartAge);
                                    if (plan.unequalPension && plan.pensionTiers?.length > 0) {
                                      const minTierStart = Math.min(...plan.pensionTiers.map(t => Number(t.startAge)));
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
                                      // Reduce DB
                                      currentDB = Math.max(0, currentDB - accumulatedPension);
                                    }
                                  }
                                }

                                totalDeathBenefit += currentDB;
                              });

                              let deathBenefitDisplay = formatNumber(totalDeathBenefit);
                              let cashInflowDisplay = totalCashInflow > 0 ? `+${formatNumber(totalCashInflow)}` : "-";
                              let rowClass = "hover:bg-slate-50";

                              if (isSurrenderYear) {
                                statusText = "มีการเวนคืน";
                                rowClass = "bg-green-50 hover:bg-green-100";
                              } else if (hasActiveCoverage) {
                                statusText = "คุ้มครอง";
                                if (totalCashInflow > 0) {
                                  statusText = "รับเงินคืน/บำนาญ | คุ้มครอง";
                                  // Highlight row if receiving money
                                  rowClass = "bg-emerald-50 hover:bg-emerald-100";
                                }
                              } else {
                                statusText = "สิ้นสุดความคุ้มครอง";
                                deathBenefitDisplay = "-";
                                rowClass = "text-slate-400";
                              }

                              const lifeExpectancy = Number(String(form.lifeExpectancy).replace(/,/g, ""));
                              if (age === lifeExpectancy) {
                                statusText = `เสียชีวิตที่อายุ ${age} → ได้รับเงินประกัน ${deathBenefitDisplay}`;
                                rowClass = "bg-red-50 hover:bg-red-100 font-bold";
                              } else if (age > lifeExpectancy) {
                                statusText = "เสียชีวิตแล้ว";
                                deathBenefitDisplay = "-";
                                cashInflowDisplay = "-";
                                rowClass = "text-slate-300";
                              }

                              const editingThisPlan = form.selectedPlanId === targetPlans[0]?.id && targetPlans[0]?.surrenderMode === "table";
                              const pIndex = form.insurancePlans.findIndex(p => p.id === targetPlans[0]?.id);

                              const svTableVal = editingThisPlan && pIndex >= 0
                                ? (form.insurancePlans[pIndex].surrenderTableData?.find(d => d.age === age)?.amount || "")
                                : "";

                              return (
                                <tr key={age} className={rowClass}>
                                  <td className="border border-slate-200 px-2 py-1">{age}</td>
                                  {editingThisPlan && (
                                    <td className="border border-slate-200 px-2 py-0.5 text-right">
                                      <input
                                        className="w-full text-right bg-blue-50/50 border-b border-blue-200 focus:outline-none focus:border-blue-500 text-xs py-1 px-1 text-blue-700"
                                        placeholder="-"
                                        value={svTableVal}
                                        onChange={(e) => updateSurrenderTable(pIndex, age, e.target.value)}
                                        onBlur={(e) => updateSurrenderTable(pIndex, age, formatInputDisplay(e.target.value))}
                                      />
                                    </td>
                                  )}
                                  <td className={`border border-slate-200 px-2 py-1 text-right ${totalCashInflow > 0 ? 'text-emerald-600 font-bold' : ''}`}>
                                    {cashInflowDisplay}
                                  </td>
                                  <td className="border border-slate-200 px-2 py-1 text-right">
                                    {deathBenefitDisplay}
                                  </td>
                                  <td className="border border-slate-200 px-2 py-1 pl-4 text-slate-500">
                                    {statusText}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )
              }





              {/* ----- MODAL 1: PROJECTED SAVINGS (คำนวณเงินออม) ----- */}
              {
                showProjectedModal && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 transition-all duration-300">
                    <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-white/20">
                      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-slate-100">
                        <h3 className="text-base font-bold text-slate-900 tracking-tight">คำนวณเงินออม</h3>
                        <button onClick={() => setShowProjectedModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-50 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all">
                          <CloseIcon className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="max-h-[80vh] overflow-y-auto custom-scrollbar">
                        {/* TABS */}
                        <div className="flex gap-1 p-1 bg-slate-100/50 rounded-2xl mx-6 mt-4 mb-2">
                          <button className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${projectedModalTab === 'details' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`} onClick={() => setProjectedModalTab('details')}>รายละเอียด</button>
                          <button className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${projectedModalTab === 'formula' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`} onClick={() => setProjectedModalTab('formula')}>สูตรคำนวณ</button>
                        </div>

                        <div className="p-6">
                          {projectedModalTab === "details" && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                              <div className="space-y-4">
                                {["เริ่มต้นจากเงินสะสมที่มีอยู่ในปัจจุบัน", "คำนวณผลตอบแทนจากเงินสะสมทั้งหมดของปีนั้น (ผลตอบแทนเฉลี่ยต่อปี)", "เพิ่มเงินออมประจำปีเข้าไปในยอดสะสม", "หากมีเงินเพิ่มเติมจากแหล่งอื่น เช่น เงินคืนประกัน ก็จะนำมาบวกกับยอดสะสมของปีนั้นด้วย", "ทำซ้ำขั้นตอน 2–4 สำหรับทุกปีจนถึงปีเกษียณ → จะได้ยอดสะสมสุดท้าย"].map((step, idx) => (
                                  <div key={idx} className="flex gap-4 text-xs text-slate-600">
                                    <div className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 font-bold text-[10px] shadow-sm">
                                      {idx + 1}
                                    </div>
                                    <div className="pt-1 leading-relaxed">{step}</div>
                                  </div>
                                ))}
                              </div>
                              <div className="rounded-2xl bg-amber-50/50 p-4 border border-amber-100/50 flex gap-3 items-start mt-4">
                                <span className="text-amber-500 text-lg">💡</span>
                                <div className="text-xs text-slate-700 pt-1">
                                  <span className="font-bold text-slate-900 block mb-1">สรุปคอนเซปต์</span>
                                  (เงินต้น + ดอกเบี้ย) + เงินออมใหม่ + เงินพิเศษ<br />คำนวณทบต้นไปเรื่อยๆ จนถึงปีเกษียณ
                                </div>
                              </div>
                            </div>
                          )}

                          {projectedModalTab === "formula" && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                              <div className="space-y-3">
                                <div className="text-sm font-bold text-slate-900">สูตรมูลค่าเงินในอนาคต (Future Value)</div>
                                <p className="text-xs text-slate-500 leading-relaxed">
                                  คำนวณโดยนำเงิน 2 ก้อนมารวมกัน คือ "เงินก้อนแรกที่โตขึ้น" และ "เงินที่ออมเพิ่มทุกปีพร้อมดอกเบี้ย"
                                </p>

                                <div className="rounded-2xl bg-slate-900 p-4 overflow-x-auto shadow-inner">
                                  <div className="font-mono text-xs text-emerald-400 whitespace-nowrap">
                                    FV = [P₀ × (1 + r)ⁿ] + [P × ((1 + r)ⁿ - 1) / r] + CashFlows
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 text-xs text-slate-500 mt-2">
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">FV</span> = มูลค่าเงินในอนาคต</div>
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">P₀</span> = เงินเริ่มต้นที่มีอยู่</div>
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">P</span> = เงินที่ออมเพิ่มต่อปี</div>
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">r</span> = ผลตอบแทนต่อปี</div>
                                  <div className="col-span-2 bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">n</span> = จำนวนปีที่ออม</div>
                                </div>
                              </div>

                              <div className="space-y-3 pt-4 border-t border-slate-100">
                                <div className="text-xs font-bold text-slate-900">ตัวอย่างการคำนวณจริง (อีก {result.yearsToRetire} ปีเกษียณ):</div>
                                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                                  <div>
                                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">ส่วนที่ 1: เงินก้อนแรกโต</div>
                                    <div className="font-mono text-xs text-slate-600 break-all">
                                      = {formatNumber(form.currentSavings)} × (1 + {Number(form.expectedReturn) / 100})^{result.yearsToRetire}
                                    </div>
                                    <div className="font-mono text-sm font-bold text-indigo-600 mt-1">
                                      = ฿ {formatNumber(result.fvLumpSum)}
                                    </div>
                                  </div>
                                  <div className="border-t border-slate-200 pt-3">
                                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">ส่วนที่ 2: เงินออมเพิ่มรายปีโต</div>
                                    <div className="font-mono text-xs text-slate-600 break-all">
                                      = ({formatNumber(form.monthlySaving)} × 12) × ((1 + {Number(form.expectedReturn) / 100})^{result.yearsToRetire} - 1) / {Number(form.expectedReturn) / 100}
                                    </div>
                                    <div className="font-mono text-sm font-bold text-indigo-600 mt-1">
                                      = ฿ {formatNumber(result.fvAnnuity)}
                                    </div>
                                  </div>
                                  {result.insuranceCashInflow > 0 && (
                                    <div className="border-t border-slate-200 pt-3">
                                      <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">ส่วนพิเศษ: เงินจากประกัน</div>
                                      <div className="font-mono text-sm font-bold text-emerald-600 mt-1">
                                        + ฿ {formatNumber(result.insuranceCashInflow)}
                                      </div>
                                    </div>
                                  )}
                                  <div className="border-t border-slate-200 pt-3 bg-white -mx-4 -mb-4 p-4 rounded-b-2xl">
                                    <div className="flex justify-between items-end">
                                      <div className="text-xs font-bold text-slate-900">รวมเงินออมทั้งหมด (FV)</div>
                                      <div className="font-mono text-lg font-black text-emerald-600">
                                        ฿ {formatNumber(result.projectedFund)}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              }

              {/* ----- MODAL 2: TARGET FUND (เงินที่ต้องการ) ----- */}
              {
                showTargetModal && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 transition-all duration-300">
                    <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-white/20">
                      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-slate-100">
                        <h3 className="text-base font-bold text-slate-900 tracking-tight">เงินที่ต้องการก่อนเกษียณ</h3>
                        <button onClick={() => setShowTargetModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-50 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all">
                          <CloseIcon className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="max-h-[80vh] overflow-y-auto custom-scrollbar">
                        <div className="flex gap-1 p-1 bg-slate-100/50 rounded-2xl mx-6 mt-4 mb-2">
                          <button className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${targetModalTab === 'details' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`} onClick={() => setTargetModalTab('details')}>รายละเอียด</button>
                          <button className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${targetModalTab === 'formula' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`} onClick={() => setTargetModalTab('formula')}>สูตรคำนวณ</button>
                        </div>

                        <div className="p-6">
                          {targetModalTab === "details" && (
                            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                              <p className="text-xs text-slate-600 leading-relaxed bg-blue-50/50 p-4 rounded-2xl border border-blue-50">
                                <span className="font-bold text-blue-700">Concept:</span> เป็นจำนวนเงินทั้งหมดที่ต้องเตรียมก่อนเกษียณ เพื่อให้ครอบคลุมค่าใช้จ่ายในช่วงเกษียณ จนถึงเงินมรดกที่ต้องมี
                              </p>
                              <div className="space-y-3">
                                <div className="text-xs font-bold text-slate-900">ขั้นตอนการคิดแบบง่ายๆ:</div>
                                <ol className="list-decimal pl-5 text-xs text-slate-600 space-y-2 marker:font-bold marker:text-blue-500">
                                  <li>รวมค่าใช้จ่ายรายปีทั้งหมด (ปรับเงินเฟ้อแล้ว) ตั้งแต่เกษียณจนถึงอายุขัย</li>
                                  <li>หักลบด้วย รายได้หลังเกษียณ (เช่น บำนาญประกันสังคม)</li>
                                  <li>หักลบด้วย ผลตอบแทนการลงทุนหลังเกษียณ (ถ้ามี)</li>
                                  <li>ผลลัพธ์ที่เหลือ คือ "เงินก้อน" ที่เราต้องเตรียมไว้</li>
                                </ol>
                                <div className="text-xs text-slate-500 mt-4 border-t pt-3 font-medium text-center">
                                  (ค่าใช้จ่ายสุทธิช่วงเกษียณ + เงินมรดก) = เป้าหมาย
                                </div>
                              </div>
                            </div>
                          )}

                          {targetModalTab === "formula" && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                              <div className="space-y-3">
                                <div className="text-sm font-bold text-slate-900">สูตรคำนวณเงินออมต่อปีที่ต้องเก็บ (PMT)</div>
                                <p className="text-xs text-slate-500 leading-relaxed">
                                  หากเราต้องการรู้ว่า "จะต้องเก็บเงินเท่าไหร่" ในแต่ละปี เพื่อให้ไปถึงเป้าหมาย เราจะใช้สูตรนี้:
                                </p>

                                <div className="rounded-2xl bg-slate-900 p-4 overflow-x-auto shadow-inner">
                                  <div className="font-mono text-xs text-blue-400 whitespace-nowrap">
                                    P = (Target - Current * (1+r)^n) / ( ((1+r)^n - 1) / r )
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 text-xs text-slate-500 mt-2">
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">P</span> = เงินออมต่อปี</div>
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">Target</span> = เงินเป้าหมายเกษียณ</div>
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">Current</span> = เงินต้นที่มีอยู่ตอนนี้</div>
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100"><span className="font-bold text-slate-900">r</span> = ผลตอบแทนต่อปี</div>
                                </div>
                              </div>

                              <div className="space-y-3 pt-4 border-t border-slate-100">
                                <div className="text-xs font-bold text-slate-900">ตัวอย่างการคำนวณจริง:</div>
                                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 overflow-x-auto">
                                  <div className="font-mono text-[10px] text-slate-600 whitespace-pre-wrap leading-relaxed break-all">
                                    P = ({formatNumber(result.targetFund)} - {formatNumber(form.currentSavings)} * (1 + {Number(form.expectedReturn) / 100})^{result.yearsToRetire})
                                    <br /><span className="text-slate-400">÷</span> ( ((1 + {Number(form.expectedReturn) / 100})^{result.yearsToRetire} - 1) ÷ {Number(form.expectedReturn) / 100} )
                                  </div>
                                  <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                                    <div className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-100">
                                      <span className="text-[10px] text-slate-500">ออมต่อปี</span>
                                      <span className="font-mono text-xs font-bold text-blue-600">฿ {formatNumber2(result.monthlyNeeded * 12, 2)}</span>
                                    </div>
                                    <div className="flex justify-between items-center bg-blue-50 p-2 rounded-lg border border-blue-100">
                                      <span className="text-[10px] text-blue-600 font-bold">ออมต่อเดือน</span>
                                      <span className="font-mono text-sm font-black text-blue-700">฿ {formatNumber2(result.monthlyNeeded, 2)}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              }

              {/* ----- MODAL 3: EXPENSE DETAILS (ค่าใช้จ่าย) ----- */}
              {
                showExpenseModal && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 transition-all duration-300">
                    <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-white/20">
                      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-slate-100">
                        <h3 className="text-base font-bold text-slate-900 tracking-tight">ค่าใช้จ่ายตอนเกษียณ</h3>
                        <button onClick={() => setShowExpenseModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-50 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all">
                          <CloseIcon className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="max-h-[80vh] overflow-y-auto custom-scrollbar">
                        <div className="flex gap-1 p-1 bg-slate-100/50 rounded-2xl mx-6 mt-4 mb-2">
                          <button className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${expenseModalTab === 'details' ? 'bg-white text-purple-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`} onClick={() => setExpenseModalTab('details')}>รายละเอียด</button>
                          <button className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${expenseModalTab === 'formula' ? 'bg-white text-purple-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`} onClick={() => setExpenseModalTab('formula')}>สูตรคำนวณ</button>
                        </div>

                        <div className="p-6">
                          {expenseModalTab === "details" && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                              <div className="h-[220px] w-full rounded-2xl border border-slate-100 p-4 bg-white shadow-sm">
                                {expenseChart ? <Line data={expenseChart.data} options={expenseChart.options} /> : <div className="flex h-full items-center justify-center text-xs text-slate-400">ไม่มีข้อมูลกราฟ</div>}
                              </div>
                              <div className="space-y-3">
                                <div className="text-xs font-bold text-slate-900 uppercase tracking-wider">ตารางค่าใช้จ่ายรายปี (จนถึงอายุขัย)</div>
                                <div className="overflow-hidden rounded-xl border border-slate-200">
                                  <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 text-slate-700 font-bold">
                                      <tr><th className="p-3 border-b">อายุ</th><th className="p-3 border-b text-right">รายเดือน</th><th className="p-3 border-b text-right">รายปี</th></tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {result.expenseSchedule.slice(0, 5).map((row) => (
                                        <tr key={row.age} className="hover:bg-slate-50 transition-colors">
                                          <td className="p-3 text-slate-600 font-medium">{row.age}</td>
                                          <td className="p-3 text-right font-medium text-purple-600">{formatNumber(row.monthly)}</td>
                                          <td className="p-3 text-right text-slate-800">{formatNumber(row.yearly)}</td>
                                        </tr>
                                      ))}
                                      {result.expenseSchedule.length > 5 && (
                                        <tr><td colSpan={3} className="p-2 text-center text-[10px] text-slate-400 bg-slate-50/50">... ดูข้อมูลเพิ่มเติม {result.expenseSchedule.length - 5} ปี ...</td></tr>
                                      )}
                                    </tbody>
                                    <tfoot className="bg-slate-900 text-white font-semibold">
                                      <tr><td className="p-3">รวมทั้งหมด</td><td className="p-3 text-right">-</td><td className="p-3 text-right text-purple-200">{formatNumber(result.totalLifetimeExpense)}</td></tr>
                                    </tfoot>
                                  </table>
                                </div>
                              </div>
                            </div>
                          )}
                          {expenseModalTab === "formula" && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                              <div className="space-y-3">
                                <div className="text-sm font-bold text-slate-900">การคิดค่าใช้จ่ายในอนาคต (Inflation Adjusted)</div>
                                <div className="rounded-2xl bg-slate-900 p-4 text-xs text-purple-200 border border-slate-800 leading-relaxed font-mono shadow-inner">
                                  Expense(n) = {formatNumber(form.retireExtraExpense)} × (1 + {Number(form.inflation) / 100}) ^ {result.yearsToRetire}
                                </div>
                                <div className="p-4 bg-purple-50 rounded-2xl border border-purple-100 text-xs text-purple-900 leading-relaxed">
                                  <span className="font-bold">หลักการ:</span> เราปรับค่าใช้จ่ายปัจจุบันให้เป็นค่าในอนาคตตามอัตราเงินเฟ้อ เพื่อให้รู้ว่าตอนเกษียณจริงต้องใช้เงิน "กี่บาท" ในค่าเงินตอนนั้น
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              }

              {/* ----- MODAL 4: MONTE CARLO DETAILS ----- */}
              {
                showMonteCarloDetails && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 transition-all duration-300">
                    <div className="w-full max-w-sm rounded-3xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-white/20">
                      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-slate-100">
                        <h3 className="text-base font-bold text-slate-900 tracking-tight">กราฟจำลอง 5 ครั้ง</h3>
                        <button onClick={() => setShowMonteCarloDetails(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-50 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all">
                          <CloseIcon className="w-5 h-5" />
                        </button>
                      </div>
                      <div className="p-6">
                        <p className="text-xs text-slate-500 mb-4 bg-slate-50 p-2 rounded-lg border border-slate-100">
                          จำลองผลลัพธ์การลงทุน (Volatility 6%)
                        </p>
                        <div className="space-y-3">
                          {mcResult.finalBalances.map((run, idx) => (
                            <div key={idx} className="flex justify-between items-center text-xs pb-2 border-b border-slate-50 last:border-0 last:pb-0">
                              <span className="text-slate-600 font-bold bg-slate-100 px-2 py-0.5 rounded text-[10px]">RUN #{idx + 1}</span>
                              <div className="flex items-center gap-2">
                                <span className={run.pass ? "text-emerald-700 font-bold font-mono" : "text-rose-700 font-bold font-mono"}>
                                  ฿{formatNumber(run.balance)}
                                </span>
                                <span className={`w-2 h-2 rounded-full ${run.pass ? "bg-emerald-500" : "bg-rose-500"}`}></span>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-5 pt-4 border-t border-slate-100 flex justify-between items-center">
                          <span className="text-xs font-bold text-slate-500">อัตราความสำเร็จ</span>
                          <span className="text-lg font-black text-slate-900">{formatNumber2(mcResult.probability * 100, 0)}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              }



              {/* Family Summary Modal - Enhanced Version */}
              {
                showFamilySummaryModal && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 transition-all duration-300">
                    <div className="w-full max-w-5xl rounded-3xl bg-white shadow-2xl relative max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-white/20 flex flex-col">

                      {/* Header */}
                      <div className="flex items-center justify-between px-8 py-5 border-b border-slate-100 bg-white sticky top-0 z-10">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                          </div>
                          <div>
                            <h3 className="text-xl font-bold text-slate-900 tracking-tight">สรุปแผนครอบครัว (Family Plan Summary)</h3>
                            <p className="text-sm text-slate-500">รายงานวิเคราะห์สุขภาพทางการเงินของครอบครัว ({familyMembers.length} ท่าน)</p>
                          </div>
                        </div>
                        <button
                          className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-50 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
                          onClick={() => setShowFamilySummaryModal(false)}
                        >
                          <CloseIcon className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Scrollable Content */}
                      <div className="overflow-y-auto p-8 custom-scrollbar bg-slate-50/50">

                        {/* 1. Executive Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                          {/* Status Card */}
                          <div className={`col-span-1 md:col-span-1 rounded-2xl p-6 border shadow-sm flex flex-col justify-center items-center text-center ${getFamilySummary().totalGap >= 0 ? "bg-white border-emerald-100" : "bg-white border-amber-100"}`}>
                            <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-3 ${getFamilySummary().totalGap >= 0 ? "bg-emerald-50 text-emerald-500" : "bg-amber-50 text-amber-500"}`}>
                              {getFamilySummary().totalGap >= 0
                                ? <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                                : <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                              }
                            </div>
                            <div className="text-sm font-bold text-slate-500 uppercase tracking-wide mb-1">สถานะภาพรวม</div>
                            <div className={`text-xl font-black ${getFamilySummary().totalGap >= 0 ? "text-emerald-600" : "text-amber-600"}`}>
                              {getFamilySummary().totalGap >= 0 ? "Mansion Grade" : "Needs Attention"}
                            </div>
                            <div className="text-xs text-slate-400 mt-2 font-medium">
                              {getFamilySummary().totalGap >= 0 ? "แผนการเงินตระกูลมั่นคงเยี่ยม" : "ควรปรับแผนเพื่อปิดความเสี่ยง"}
                            </div>
                          </div>

                          {/* Wealth Stats */}
                          <div className="col-span-1 md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden">
                              <div className="absolute top-0 right-0 w-20 h-20 bg-blue-500/5 rounded-full -mr-6 -mt-6"></div>
                              <div className="text-xs text-slate-500 font-bold uppercase tracking-wide mb-2">เป้าหมายรวม (Target)</div>
                              <div className="text-2xl font-black text-slate-800 tracking-tight">฿{formatNumber(getFamilySummary().totalTarget)}</div>
                              <div className="mt-2 text-[10px] text-slate-400">ทรัพย์สินที่ต้องมีเมื่อเกษียณ</div>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden">
                              <div className="absolute top-0 right-0 w-20 h-20 bg-indigo-500/5 rounded-full -mr-6 -mt-6"></div>
                              <div className="text-xs text-indigo-600 font-bold uppercase tracking-wide mb-2">คาดการณ์ (Projected)</div>
                              <div className="text-2xl font-black text-indigo-600 tracking-tight">฿{formatNumber(getFamilySummary().totalProjected)}</div>
                              <div className="mt-2 text-[10px] text-indigo-400">ทรัพย์สินที่จะมีตามแผนปัจจุบัน</div>
                            </div>

                            <div className={`p-5 rounded-2xl border shadow-sm relative overflow-hidden ${getFamilySummary().totalGap >= 0 ? "bg-emerald-50 border-emerald-100" : "bg-rose-50 border-rose-100"}`}>
                              <div className="text-xs font-bold uppercase tracking-wide mb-2 flex items-center gap-2">
                                Gap Analysis
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${getFamilySummary().totalGap >= 0 ? "bg-emerald-200 text-emerald-800" : "bg-rose-200 text-rose-800"}`}>
                                  {getFamilySummary().totalGap >= 0 ? "SURPLUS" : "SHORTFALL"}
                                </span>
                              </div>
                              <div className={`text-2xl font-black tracking-tight ${getFamilySummary().totalGap >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                                {getFamilySummary().totalGap >= 0 ? "+" : "-"}{formatNumber(Math.abs(getFamilySummary().totalGap))}
                              </div>
                              <div className={`mt-2 text-[10px] font-medium ${getFamilySummary().totalGap >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                {getFamilySummary().totalGap >= 0 ? "มีเงินเหลือใช้เกินเป้าหมาย" : "ยังขาดเงินทุนอีกจำนวนหนึ่ง"}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 2. Analysis & Insight Section */}
                        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm mb-8">
                          <h4 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                            <span className="text-amber-500">💡</span>
                            บทวิเคราะห์และคำแนะนำ (Insight & Recommendation)
                          </h4>

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                            {/* Left: Text Analysis */}
                            <div className="space-y-6">
                              <div>
                                <div className="text-sm font-bold text-slate-700 mb-2">สรุปผลการประเมิน</div>
                                <p className="text-sm text-slate-500 leading-relaxed">
                                  จากการประเมินแผนการเกษียณของสมาชิกในครอบครัวทั้ง {familyMembers.length} ท่าน พบว่า
                                  {getFamilySummary().totalGap >= 0
                                    ? " ภาพรวมสถานะทางการเงินมีความแข็งแกร่งมาก (Strong Financial Health) สามารถบรรลุเป้าหมายเกษียณได้ทุกคน โดยมีส่วนเกินทุนสำรองที่เพียงพอ แนะนำให้พิจารณาการลงทุนเพื่อเพิ่มความมั่งคั่ง (Wealth Accumulation) หรือส่งต่อมรดก"
                                    : " ภาพรวมยังมีความเสี่ยงที่จะเงินไม่พอใช้หลังเกษียณ (Potential Shortfall) โดยเฉพาะในช่วงปลายของแผน จำเป็นต้องปรับปรุงโครงสร้างการออมหรือลดค่าใช้จ่ายเป้าหมายลง เพื่อปิดช่องว่างทางการเงินนี้"}
                                </p>
                              </div>

                              <div className="space-y-3">
                                <div className="text-sm font-bold text-slate-700">ข้อแนะนำ (Action Plan)</div>
                                <ul className="space-y-3">
                                  {getFamilySummary().totalMonthlySavingsCurrent < getFamilySummary().totalMonthlyNeeded && (
                                    <li className="flex gap-3 text-sm text-slate-600 bg-amber-50 p-3 rounded-xl border border-amber-100">
                                      <div className="flex-shrink-0 text-amber-500 mt-0.5"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg></div>
                                      <div>
                                        <span className="font-bold text-amber-800">เพิ่มการออมด่วน:</span> ควรพิจารณาออมเพิ่มรวมกันอีก <span className="font-bold">฿{formatNumber2(getFamilySummary().totalMonthlyNeeded - getFamilySummary().totalMonthlySavingsCurrent, 0)}</span> ต่อเดือน
                                      </div>
                                    </li>
                                  )}
                                  <li className="flex gap-3 text-sm text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <div className="flex-shrink-0 text-blue-500 mt-0.5"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg></div>
                                    <div>
                                      <span className="font-bold text-slate-800">ปรับพอร์ตการลงทุน:</span> ตรวจสอบว่าผลตอบแทนเฉลี่ย (Expected Return) สอดคล้องกับความเสี่ยงที่รับได้หรือไม่ การเพิ่มผลตอบแทนเพียง 1-2% สามารถลดเงินออมที่ต้องใช้ได้มหาศาล
                                    </div>
                                  </li>
                                  <li className="flex gap-3 text-sm text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <div className="flex-shrink-0 text-purple-500 mt-0.5"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" /></svg></div>
                                    <div>
                                      <span className="font-bold text-slate-800">จัดการความคุ้มครอง:</span> ตรวจสอบสิทธิประโยชน์ทางภาษีและการประกันสุขภาพ เพื่อลดภาระค่าใช้จ่ายแฝงหลังเกษียณ
                                    </div>
                                  </li>
                                </ul>
                              </div>
                            </div>

                            {/* Right: Savings Performance */}
                            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 flex flex-col justify-center">
                              <div className="text-center mb-6">
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Efficiency Score</span>
                                <div className="text-4xl font-black text-slate-800 mt-2 mb-1">
                                  {((getFamilySummary().totalMonthlySavingsCurrent / (getFamilySummary().totalMonthlyNeeded || 1)) * 100).toFixed(0)}<span className="text-2xl text-slate-400">%</span>
                                </div>
                                <div className="text-xs text-slate-500">ประสิทธิภาพการออมต่อเป้าหมาย</div>
                              </div>

                              <div className="space-y-4">
                                <div>
                                  <div className="flex justify-between text-xs font-semibold text-slate-600 mb-2">
                                    <span>ออมจริง (Actual)</span>
                                    <span>฿{formatNumber(getFamilySummary().totalMonthlySavingsCurrent)}</span>
                                  </div>
                                  <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                                    <div className="h-full bg-slate-800 rounded-full" style={{ width: `${Math.min(100, (getFamilySummary().totalMonthlySavingsCurrent / (getFamilySummary().totalMonthlyNeeded || 1)) * 100)}%` }}></div>
                                  </div>
                                </div>
                                <div>
                                  <div className="flex justify-between text-xs font-semibold text-indigo-600 mb-2">
                                    <span>เป้าหมาย (Needed)</span>
                                    <span>฿{formatNumber2(getFamilySummary().totalMonthlyNeeded, 0)}</span>
                                  </div>
                                  <div className="h-2 w-full bg-indigo-100 rounded-full overflow-hidden relative">
                                    <div className="absolute right-0 top-0 bottom-0 w-0.5 bg-indigo-500"></div>
                                    <div className="h-full bg-indigo-500/20 w-full"></div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 3. Detailed Member Breakdown Table */}
                        <div className="space-y-4">
                          <h4 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <span className="text-blue-500">👥</span>
                            รายละเอียดรายบุคคล (Individual Breakdown)
                          </h4>

                          <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-sm bg-white">
                            <table className="w-full text-sm text-left">
                              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                                <tr>
                                  <th className="py-4 px-6 w-[25%]">สมาชิก (Member)</th>
                                  <th className="py-4 px-6 text-right w-[10%]">อายุเหลือเก็บ (Yrs)</th>
                                  <th className="py-4 px-6 text-right w-[20%]">เป้าหมาย (Target)</th>
                                  <th className="py-4 px-6 text-left w-[25%] pl-8">ความก้าวหน้า (Progress)</th>
                                  <th className="py-4 px-6 text-right w-[20%]">สถานะ (Status)</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-50">
                                {familyMembers.map((m, idx) => {
                                  // Re-calculate for each member
                                  const isCurrent = String(m.id) === String(currentMemberId);
                                  const inputs = buildRetirementInputs({
                                    form: isCurrent ? form : m.form,
                                    gender: isCurrent ? gender : m.gender,
                                    savingMode: isCurrent ? savingMode : m.savingMode,
                                    returnMode: isCurrent ? returnMode : m.returnMode,
                                    allocations: isCurrent ? allocations : m.allocations
                                  });
                                  const res = calculateRetirement(inputs);
                                  const progress = Math.min(100, (res.projectedFund / (res.targetFund || 1)) * 100);
                                  const yearsLeft = Number(m.form.retireAge) - Number(m.form.currentAge);

                                  // Relation translation
                                  const relationMap: Record<string, string> = {
                                    self: "ตนเอง", spouse: "คู่สมรส", child: "บุตร", father: "บิดา", mother: "มารดา", relative: "ญาติ"
                                  };

                                  return (
                                    <tr key={m.id} className="hover:bg-slate-50/50 transition-colors group">
                                      <td className="py-5 px-6">
                                        <div className="flex items-center gap-4">
                                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shadow-sm ring-2 ring-white
                                            ${res.status === "enough" ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600"}`}>
                                            {m.name.charAt(0)}
                                          </div>
                                          <div>
                                            <div className="font-bold text-slate-800 text-base">{m.name}</div>
                                            <div className="text-xs text-slate-400">{relationMap[m.relation || "self"] || m.relation} • อายุ {m.form.currentAge} ปี</div>
                                          </div>
                                        </div>
                                      </td>
                                      <td className="py-5 px-6 text-right">
                                        <span className="font-bold text-slate-700">{Math.max(0, yearsLeft)}</span> <span className="text-xs text-slate-400 font-normal">ปี</span>
                                      </td>
                                      <td className="py-5 px-6 text-right">
                                        <div className="font-bold text-slate-700">฿{formatNumber(res.targetFund)}</div>
                                        <div className="text-[10px] text-slate-400">ออมเดือนละ {formatNumber(Number(m.form.monthlySaving))}</div>
                                      </td>
                                      <td className="py-5 px-6 pl-8">
                                        <div className="flex items-center justify-between text-xs mb-1.5">
                                          <span className="font-bold text-slate-600">฿{formatNumber(res.projectedFund)}</span>
                                          <span className={res.status === "enough" ? "text-emerald-600 font-bold" : "text-amber-600 font-bold"}>{progress.toFixed(0)}%</span>
                                        </div>
                                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                          <div className={`h-full rounded-full transition-all ${res.status === "enough" ? "bg-emerald-500" : "bg-amber-500"}`} style={{ width: `${progress}%` }}></div>
                                        </div>
                                      </td>
                                      <td className="py-5 px-6 text-right">
                                        {res.status === "enough" ? (
                                          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                                            <span className="text-xs font-bold">Planned</span>
                                          </div>
                                        ) : (
                                          <div className="inline-flex flex-col items-end">
                                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-100 mb-1">
                                              <span className="text-xs font-bold">Shortfall</span>
                                            </div>
                                            <div className="text-[10px] text-rose-600 font-medium">ขาดอีก ฿{formatNumber(Math.abs(res.gap))}</div>
                                          </div>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                      </div>

                      {/* Footer Actions */}
                      <div className="p-4 bg-white border-t border-slate-100 flex justify-end gap-3 sticky bottom-0 z-10">
                        <Button variant="outline" className="border-slate-200 text-slate-600" onClick={() => setShowFamilySummaryModal(false)}>ปิดหน้าต่าง</Button>
                        <Button className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200" onClick={() => window.print()}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2"><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></svg>
                          พิมพ์รายงาน
                        </Button>
                      </div>

                    </div>
                  </div>
                )
              }

            </div>
          )}
        </main>
      </div >
    </div >
  );
}