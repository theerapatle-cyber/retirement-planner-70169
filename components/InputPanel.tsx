"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

// --- TYPES (Mirrored) ---
// Keep types exactly as they were to ensure compatibility
import { InsurancePlan, Allocation, FormState } from "@/types/forms";

// --- ICONS & UI HELPERS ---
const RoundStepButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ children, ...props }) => (
    <button
        {...props}
        type="button"
        className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-xl text-slate-500 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm active:scale-95"
    >
        {children}
    </button>
);

const CloseIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
    </svg>
);

const ChevronDown = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <path d="m6 9 6 6 6-6" />
    </svg>
);

const CheckIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <polyline points="20 6 9 17 4 12" />
    </svg>
);

// Formatting Helper
const nfNoDecimal = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 0 });
function formatInputDisplay(v: string | number) {
    const num = typeof v === "string" ? Number(String(v).replace(/,/g, "") || 0) : v;
    return isNaN(num) ? "0" : nfNoDecimal.format(num);
}

// --- PROPS INTERFACE ---
interface InputPanelProps {
    form: FormState;
    setForm: React.Dispatch<React.SetStateAction<FormState>>;
    inputStep: number;
    setInputStep: React.Dispatch<React.SetStateAction<number>>;
    handleChange: (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleNumericFocus: (field: keyof FormState) => (e: React.FocusEvent<HTMLInputElement>) => void;
    handleNumericBlur: (field: keyof FormState) => (e: React.FocusEvent<HTMLInputElement>) => void;
    changeBy: (field: keyof FormState, diff: number) => () => void;

    gender: "male" | "female";
    setGender: (g: "male" | "female") => void;
    savingMode: "flat" | "step5";
    setSavingMode: (m: "flat" | "step5") => void;
    returnMode: "avg" | "custom";
    setReturnMode: (m: "avg" | "custom") => void;
    allocations: Allocation[];
    updateAllocation: (id: number, field: keyof Allocation) => (e: React.ChangeEvent<HTMLInputElement>) => void;

    // Insurance Handlers
    addInsurancePlan: () => void;
    updateInsurancePlan: (index: number, field: keyof InsurancePlan, value: any) => void;
    removeInsurancePlan: (id: string) => void;
    addInsurancePlanTier: (index: number) => void;
    updateInsurancePlanTier: (planIndex: number, tierIndex: number, field: string, value: string) => void;
    removeInsurancePlanTier: (planIndex: number, tierIndex: number) => void;

    // Results / Table
    setShowResult: (b: boolean) => void;
    handleSavePlan: () => void;
    setShowInsuranceTable: (b: boolean) => void;
}

const TOTAL_STEPS = 5;

const STEPS_INFO = [
    { title: "Identity", desc: "Let's start with who you are." },
    { title: "Timeline", desc: "Define your life's milestones." },
    { title: "Wealth", desc: "Your current financial foundation." },
    { title: "Growth", desc: "Investment strategy & assumptions." },
    { title: "The Goal", desc: "Your dream retirement lifestyle." },
];

export default function InputPanel({
    form, setForm, inputStep, setInputStep, handleChange, handleNumericFocus, handleNumericBlur, changeBy,
    gender, setGender, savingMode, setSavingMode, returnMode, setReturnMode, allocations, updateAllocation,
    addInsurancePlan, updateInsurancePlan, removeInsurancePlan, addInsurancePlanTier, updateInsurancePlanTier, removeInsurancePlanTier,
    setShowResult, handleSavePlan, setShowInsuranceTable
}: InputPanelProps) {

    // Ensure we are within bounds if step logic changes
    const safeStep = Math.min(Math.max(1, inputStep), TOTAL_STEPS);

    const handleNext = () => {
        if (safeStep < TOTAL_STEPS) setInputStep(s => s + 1);
        else {
            handleSavePlan();
            setShowResult(true);
        }
    };

    const handleBack = () => {
        if (safeStep > 1) setInputStep(s => s - 1);
    };

    return (
        <div className="flex-1 min-h-screen flex flex-col bg-[#F8FAFC] overflow-hidden relative">
            {/* Background Decoration */}
            <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] bg-blue-100/50 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[500px] bg-indigo-100/50 rounded-full blur-[100px] pointer-events-none" />

            <div className="max-w-7xl mx-auto w-full px-6 py-8 flex-1 flex flex-col">

                {/* Header / Nav */}
                <div className="flex items-center justify-between mb-8 z-10">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#1E40AF] rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-indigo-200">
                            RP
                        </div>
                        <span className="font-bold text-slate-800 tracking-tight hidden md:block">Retirement Planner</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200 shadow-sm pr-4">
                            <span className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
                                {safeStep}
                            </span>
                            <span className="text-sm font-semibold text-slate-600">
                                of {TOTAL_STEPS}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-start pb-12">

                    {/* Left Panel: Narrative & Guide */}
                    <div className="lg:col-span-4 space-y-8 sticky top-24 hidden lg:block animate-in slide-in-from-left-8 duration-700">
                        <div className="space-y-4">
                            <div className="text-sm font-bold text-indigo-600 uppercase tracking-widest">{STEPS_INFO[safeStep - 1].title}</div>
                            <h1 className="text-4xl lg:text-5xl font-light text-slate-900 leading-[1.15]">
                                {safeStep === 1 && <>Let's design your <span className="font-semibold block text-indigo-900">Financial Future.</span></>}
                                {safeStep === 2 && <>Time is your <span className="font-semibold block text-indigo-900">Most Valuable Asset.</span></>}
                                {safeStep === 3 && <>Building your <span className="font-semibold block text-indigo-900">Wealth Foundation.</span></>}
                                {safeStep === 4 && <>Let money work <span className="font-semibold block text-indigo-900">Harder for You.</span></>}
                                {safeStep === 5 && <>Define your <span className="font-semibold block text-indigo-900">Dream Lifecycle.</span></>}
                            </h1>
                            <p className="text-lg text-slate-500 leading-relaxed max-w-md">
                                {STEPS_INFO[safeStep - 1].desc} We'll use this to calculate your precise gap and success probability.
                            </p>
                        </div>

                        {/* Step Progress Visual */}
                        <div className="space-y-4 pt-8">
                            {STEPS_INFO.map((s, idx) => (
                                <div key={idx} className={`flex items-center gap-4 transition-all duration-300 ${idx + 1 === safeStep ? "opacity-100 translate-x-2" : "opacity-40"}`}>
                                    <div className={`w-3 h-3 rounded-full ${idx + 1 <= safeStep ? "bg-[#1E40AF]" : "bg-slate-300"}`} />
                                    <span className={`text-sm font-medium ${idx + 1 === safeStep ? "text-indigo-900" : "text-slate-500"}`}>{s.title}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Right Panel: The Form */}
                    <div className="lg:col-span-8 w-full animate-in slide-in-from-bottom-8 duration-500 flex flex-col justify-between min-h-[600px]">
                        <div className="glass-panel p-8 lg:p-12 relative overflow-hidden">

                            {/* Mobile Title */}
                            <div className="lg:hidden mb-8">
                                <h2 className="text-3xl font-light text-slate-900 mb-2">{STEPS_INFO[safeStep - 1].title}</h2>
                                <p className="text-slate-500">{STEPS_INFO[safeStep - 1].desc}</p>
                            </div>

                            {/* --- STEP 1: IDENTITY --- */}
                            {safeStep === 1 && (
                                <div className="space-y-10">
                                    <div className="space-y-4">
                                        <Label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Plan Name</Label>
                                        <Input className="h-16 text-2xl bg-slate-50 border-transparent focus:bg-white focus:ring-4 focus:ring-indigo-100 rounded-2xl px-6 transition-all" placeholder="e.g. My Freedom Plan" value={form.planName} onChange={handleChange("planName")} />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="space-y-4">
                                            <Label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Current Age</Label>
                                            <div className="flex items-center gap-4">
                                                <RoundStepButton onClick={changeBy("currentAge", -1)}>-</RoundStepButton>
                                                <div className="relative flex-1">
                                                    <Input className="h-16 text-3xl font-bold text-center text-slate-900 bg-white border-slate-200 shadow-sm rounded-2xl" value={form.currentAge} onChange={handleChange("currentAge")} onFocus={handleNumericFocus("currentAge")} onBlur={handleNumericBlur("currentAge")} />
                                                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">Years</span>
                                                </div>
                                                <RoundStepButton onClick={changeBy("currentAge", 1)}>+</RoundStepButton>
                                            </div>
                                        </div>
                                        <div className="space-y-4">
                                            <Label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Gender</Label>
                                            <div className="grid grid-cols-2 gap-4 h-16 bg-slate-100 p-2 rounded-2xl">
                                                <button onClick={() => setGender("male")} className={`rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${gender === "male" ? "bg-white text-indigo-900 shadow-md" : "text-slate-400 hover:text-slate-600"}`}>
                                                    <span>Male</span>
                                                </button>
                                                <button onClick={() => setGender("female")} className={`rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${gender === "female" ? "bg-white text-pink-600 shadow-md" : "text-slate-400 hover:text-slate-600"}`}>
                                                    <span>Female</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* --- STEP 2: TIMELINE --- */}
                            {safeStep === 2 && (
                                <div className="space-y-10">
                                    <div className="p-6 bg-blue-50/50 rounded-3xl border border-blue-100 mb-8 flex gap-6 items-center">
                                        <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-2xl shadow-sm">🕰️</div>
                                        <div>
                                            <h3 className="font-bold text-slate-800 text-lg">Planning Horizon</h3>
                                            <p className="text-slate-500 leading-snug">You are planning for <span className="font-bold text-indigo-600">{Math.max(0, Number(form.retireAge) - Number(form.currentAge))} years</span> of work and <span className="font-bold text-indigo-600">{Math.max(0, Number(form.lifeExpectancy) - Number(form.retireAge))} years</span> of retirement.</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <div className="space-y-4">
                                            <Label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Retirement Age</Label>
                                            <div className="flex items-center gap-4">
                                                <RoundStepButton onClick={changeBy("retireAge", -1)}>-</RoundStepButton>
                                                <div className="relative flex-1">
                                                    <Input className="h-16 text-3xl font-bold text-center text-slate-900 bg-white border-slate-200 shadow-sm rounded-2xl" value={form.retireAge} onChange={handleChange("retireAge")} onFocus={handleNumericFocus("retireAge")} onBlur={handleNumericBlur("retireAge")} />
                                                </div>
                                                <RoundStepButton onClick={changeBy("retireAge", 1)}>+</RoundStepButton>
                                            </div>
                                        </div>
                                        <div className="space-y-4">
                                            <Label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Life Expectancy</Label>
                                            <div className="flex items-center gap-4">
                                                <RoundStepButton onClick={changeBy("lifeExpectancy", -1)}>-</RoundStepButton>
                                                <div className="relative flex-1">
                                                    <Input className="h-16 text-3xl font-bold text-center text-slate-900 bg-white border-slate-200 shadow-sm rounded-2xl" value={form.lifeExpectancy} onChange={handleChange("lifeExpectancy")} onFocus={handleNumericFocus("lifeExpectancy")} onBlur={handleNumericBlur("lifeExpectancy")} />
                                                </div>
                                                <RoundStepButton onClick={changeBy("lifeExpectancy", 1)}>+</RoundStepButton>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* --- STEP 3: WEALTH --- */}
                            {safeStep === 3 && (
                                <div className="space-y-8">
                                    <div className="bg-emerald-50/30 p-8 rounded-[24px] border border-emerald-100/50 space-y-6">
                                        <div className="flex items-center gap-4 mb-2">
                                            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center text-emerald-600">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
                                            </div>
                                            <h3 className="text-xl font-bold text-emerald-900">Wealth Accumulation</h3>
                                        </div>

                                        <div className="space-y-4">
                                            <Label className="text-base font-bold text-slate-700">Accumulated Savings (Today)</Label>
                                            <div className="relative group">
                                                <Input className="h-16 text-2xl font-semibold bg-white border-slate-200 pl-12 rounded-2xl shadow-sm group-hover:border-emerald-300 transition-colors" value={form.currentSavings} onChange={handleChange("currentSavings")} onFocus={handleNumericFocus("currentSavings")} onBlur={handleNumericBlur("currentSavings")} />
                                                <div className="absolute left-5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">฿</div>
                                            </div>
                                        </div>

                                        <div className="space-y-4">
                                            <Label className="text-base font-bold text-slate-700">Monthly Contribution</Label>
                                            <div className="relative group">
                                                <Input className="h-16 text-2xl font-semibold bg-white border-slate-200 pl-12 rounded-2xl shadow-sm group-hover:border-emerald-300 transition-colors" value={form.monthlySaving} onChange={handleChange("monthlySaving")} onFocus={handleNumericFocus("monthlySaving")} onBlur={handleNumericBlur("monthlySaving")} />
                                                <div className="absolute left-5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">฿</div>
                                                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                                    <RoundStepButton onClick={changeBy("monthlySaving", 1000)} style={{ width: 32, height: 32, fontSize: 16 }}>+</RoundStepButton>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="pt-2">
                                            <label className="flex items-center gap-4 cursor-pointer p-4 hover:bg-white/50 rounded-2xl transition-colors border border-transparent hover:border-slate-200">
                                                <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-colors ${savingMode === "step5" ? "bg-emerald-500 border-emerald-500" : "border-slate-300"}`}>
                                                    {savingMode === "step5" && <CheckIcon className="w-4 h-4 text-white" />}
                                                </div>
                                                <input type="checkbox" className="hidden" checked={savingMode === "step5"} onChange={(e) => setSavingMode(e.target.checked ? "step5" : "flat")} />
                                                <div>
                                                    <span className="font-bold text-slate-800 block">Enable Step-up Saving</span>
                                                    <span className="text-sm text-slate-500">Increase savings as you age (Simulation)</span>
                                                </div>
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* --- STEP 4: GROWTH --- */}
                            {safeStep === 4 && (
                                <div className="space-y-8">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                                            <div className="flex justify-between items-center">
                                                <Label className="font-bold text-slate-700">Expected Return</Label>
                                                <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-1 rounded-lg">Pre-Retire</span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <Input className="h-14 text-xl font-bold text-center bg-slate-50 border-0 rounded-2xl" value={form.expectedReturn} onChange={handleChange("expectedReturn")} disabled={returnMode === "custom"} />
                                                <span className="text-xl font-bold text-slate-400">%</span>
                                            </div>
                                        </div>
                                        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                                            <div className="flex justify-between items-center">
                                                <Label className="font-bold text-slate-700">Inflation Rate</Label>
                                                <span className="bg-rose-100 text-rose-700 text-xs font-bold px-2 py-1 rounded-lg">Impact</span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <Input className="h-14 text-xl font-bold text-center bg-slate-50 border-0 rounded-2xl" value={form.inflation} onChange={handleChange("inflation")} />
                                                <span className="text-xl font-bold text-slate-400">%</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-slate-50 rounded-3xl p-6 border border-slate-100">
                                        <div className="flex items-center justify-between mb-6">
                                            <h3 className="font-bold text-slate-900 text-lg">Asset Allocation</h3>
                                            <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-200">
                                                <button onClick={() => setReturnMode("avg")} className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${returnMode === "avg" ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50"}`}>Simple %</button>
                                                <button onClick={() => setReturnMode("custom")} className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${returnMode === "custom" ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50"}`}>Portfolio</button>
                                            </div>
                                        </div>

                                        {returnMode === "custom" && (
                                            <div className="space-y-4 animate-in slide-in-from-top-4">
                                                {allocations.map((a) => (
                                                    <div key={a.id} className="flex items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                                        <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold">{a.id}</div>
                                                        <div className="flex-1">
                                                            <Input className="h-10 border-0 bg-transparent font-bold text-base p-0 focus:ring-0" value={a.name} onChange={updateAllocation(a.id, "name")} />
                                                            <span className="text-xs text-slate-400">Return {a.expectedReturn}%</span>
                                                        </div>
                                                        <div className="w-24 relative">
                                                            <Input className="h-10 text-center bg-slate-50 border-transparent rounded-lg font-bold pr-6" value={a.weight} onChange={updateAllocation(a.id, "weight")} />
                                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {returnMode === "avg" && <p className="text-slate-400 text-sm text-center py-4">Using flat expected return rate above.</p>}
                                    </div>
                                </div>
                            )}

                            {/* --- STEP 5: GOALS & LEGACY (Combined) --- */}
                            {safeStep === 5 && (
                                <div className="space-y-8">
                                    <div className="bg-indigo-50/30 p-8 rounded-[24px] border border-indigo-100/50 text-center space-y-6">
                                        <div className="w-16 h-16 bg-white rounded-full mx-auto flex items-center justify-center text-3xl shadow-sm">🏝️</div>
                                        <div>
                                            <h3 className="text-2xl font-bold text-slate-900">Retirement Lifestyle</h3>
                                            <p className="text-slate-500 text-sm">How much do you need per month (in today's value)?</p>
                                        </div>

                                        <div className="relative max-w-xs mx-auto">
                                            <Input className="h-20 text-4xl font-black text-center text-indigo-700 bg-white border-indigo-100 shadow-lg shadow-indigo-100/50 rounded-3xl focus:ring-4 focus:ring-indigo-100 transition-all" value={form.retireExtraExpense} onChange={handleChange("retireExtraExpense")} onFocus={handleNumericFocus("retireExtraExpense")} onBlur={handleNumericBlur("retireExtraExpense")} />
                                            <div className="absolute -right-12 top-1/2 -translate-y-1/2 flex flex-col gap-2">
                                                <RoundStepButton onClick={changeBy("retireExtraExpense", 5000)} style={{ width: 36, height: 36, fontSize: 14 }}>▲</RoundStepButton>
                                                <RoundStepButton onClick={changeBy("retireExtraExpense", -5000)} style={{ width: 36, height: 36, fontSize: 14 }}>▼</RoundStepButton>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-4">
                                            <Label className="font-bold text-slate-700">Other Income (Pension)</Label>
                                            <Input className="h-14 bg-white border-slate-200 rounded-2xl" value={form.retireMonthlyIncome} onChange={handleChange("retireMonthlyIncome")} onFocus={handleNumericFocus("retireMonthlyIncome")} onBlur={handleNumericBlur("retireMonthlyIncome")} placeholder="Monthly Amount" />
                                        </div>
                                        <div className="space-y-4">
                                            <Label className="font-bold text-slate-700">Legacy Goal</Label>
                                            <Input className="h-14 bg-white border-slate-200 rounded-2xl" value={form.legacyFund} onChange={handleChange("legacyFund")} onFocus={handleNumericFocus("legacyFund")} onBlur={handleNumericBlur("legacyFund")} placeholder="Leave for heirs" />
                                        </div>
                                    </div>
                                    <div className="pt-4 border-t border-slate-100">
                                        <Button onClick={addInsurancePlan} variant="outline" className="w-full h-14 rounded-2xl border-dashed border-2 border-slate-300 text-slate-500 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 flex items-center justify-center gap-2">
                                            <span>+ Add Insurance Policy</span>
                                            <span className="bg-slate-100 text-xs px-2 py-1 rounded text-slate-600">{form.insurancePlans.filter(p => p.active).length} Active</span>
                                        </Button>
                                    </div>
                                </div>
                            )}

                        </div>

                        {/* Navigation Actions */}
                        <div className="flex items-center justify-between pt-8 px-4">
                            <button
                                onClick={handleBack}
                                disabled={safeStep === 1}
                                className={`px-6 py-3 rounded-2xl font-bold transition-colors flex items-center gap-2 ${safeStep === 1 ? "text-slate-300 cursor-not-allowed" : "text-slate-600 hover:bg-slate-100"}`}
                            >
                                ← Back
                            </button>

                            <button
                                onClick={handleNext}
                                className="px-10 py-4 rounded-full bg-[#1E40AF] hover:bg-blue-900 text-white font-bold shadow-xl shadow-slate-200 transition-all transform hover:scale-105 active:scale-95 text-lg flex items-center gap-3 relative overflow-hidden group"
                            >
                                <span className="relative z-10">{safeStep === TOTAL_STEPS ? "Analyze Plan ✨" : "Next Step"}</span>
                                {safeStep < TOTAL_STEPS && <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="relative z-10"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>}
                                <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
