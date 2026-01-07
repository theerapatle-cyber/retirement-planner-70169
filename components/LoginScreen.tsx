import React, { useState } from "react";
import { Button } from "@/components/ui/button";

export const LoginScreen = ({ onLogin }: { onLogin: (name: string) => void }) => {
    const [name, setName] = useState("User");

    return (
        <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans selection:bg-indigo-500/30">
            {/* Animated Background Mesh */}
            <div className="absolute inset-0 w-full h-full overflow-hidden z-0 pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-blue-500/20 blur-[100px] animate-in fade-in zoom-in duration-1000" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-indigo-500/20 blur-[100px] animate-in fade-in zoom-in duration-1000 delay-300" />
                <div className="absolute top-[40%] left-[40%] w-[30vw] h-[30vw] rounded-full bg-emerald-400/10 blur-[80px] animate-pulse delay-700" />
            </div>

            <div className="w-full max-w-6xl h-[85vh] max-h-[800px] grid grid-cols-1 lg:grid-cols-12 shadow-[0_40px_100px_-15px_rgba(0,0,0,0.1)] rounded-[32px] overflow-hidden z-10 bg-white/80 backdrop-blur-2xl ring-1 ring-white/50 animate-in fade-in slide-in-from-bottom-8 duration-700 relative">

                {/* Decorative branding overlay */}
                <div className="absolute top-6 left-8 z-20 flex items-center gap-2 lg:hidden">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold shadow-lg shadow-blue-600/30">R</div>
                    <span className="font-bold text-slate-800 tracking-tight">Retirement Planner</span>
                </div>

                {/* Left Side: Illustration & Value Prop (7 cols) */}
                <div className="hidden lg:flex lg:col-span-7 bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 text-white relative flex-col justify-between p-16 overflow-hidden">
                    {/* Abstract Pattern */}
                    <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(#ffffff 1px, transparent 1px)", backgroundSize: "32px 32px" }}></div>

                    {/* Glowing Orbs */}
                    <div className="absolute top-1/4 right-1/4 w-64 h-64 bg-blue-500/30 rounded-full blur-[64px] mix-blend-screen animate-pulse"></div>
                    <div className="absolute bottom-0 left-0 w-96 h-96 bg-indigo-500/20 rounded-full blur-[80px] mix-blend-screen"></div>

                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-md text-white shadow-inner ring-1 ring-white/20">
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M2 12h20" /><path d="m4.93 4.93 14.14 14.14" /><path d="m19.07 4.93-14.14 14.14" /></svg>
                            </div>
                            <span className="text-xl font-bold tracking-tight text-blue-50">Retirement Planner</span>
                        </div>

                        <h1 className="text-5xl font-bold leading-tight tracking-tight mb-6">
                            วางแผนอนาคต<br />
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-200 to-indigo-200">เพื่อชีวิตที่คุณเลือกได้</span>
                        </h1>
                        <p className="text-blue-100/80 text-lg font-light leading-relaxed max-w-lg">
                            ไม่ใช่แค่เครื่องมือคำนวณ แต่คือแผนที่นำทางสู่ความมั่นคงทางการเงิน ด้วยระบบจำลองสถานการณ์อัจฉริยะที่เข้าใจง่ายและแม่นยำ
                        </p>
                    </div>

                    {/* Feature Highlights */}
                    <div className="relative z-10 grid grid-cols-2 gap-8 mt-12">
                        <div className="space-y-3">
                            <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 text-emerald-300">
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>
                            </div>
                            <h3 className="font-semibold text-white">Visual Analytics</h3>
                            <p className="text-xs text-blue-200/60 leading-relaxed">เห็นภาพการเติบโตของสินทรัพย์ด้วยกราฟที่เข้าใจง่าย</p>
                        </div>
                        <div className="space-y-3">
                            <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 text-indigo-300">
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M2 12h20" /><path d="m4.93 4.93 14.14 14.14" /><path d="m19.07 4.93-14.14 14.14" /></svg>
                            </div>
                            <h3 className="font-semibold text-white">Monte Carlo Sim</h3>
                            <p className="text-xs text-blue-200/60 leading-relaxed">ประเมินความเสี่ยงด้วยการจำลองสถานการณ์กว่า 1,000 รูปแบบ</p>
                        </div>
                    </div>

                    <div className="relative z-10 pt-8 border-t border-white/10 flex justify-between items-end">
                        <div className="text-[10px] text-blue-300/40 uppercase tracking-widest font-semibold">
                            Financial Freedom OS v2.0
                        </div>
                    </div>
                </div>

                {/* Right Side: Login Form (5 cols) */}
                <div className="col-span-1 lg:col-span-5 flex flex-col justify-center p-10 lg:p-16 bg-white/60 relative">
                    <div className="absolute top-0 right-0 p-8 hidden lg:block">
                        <div className="flex gap-1">
                            <div className="w-3 h-3 rounded-full bg-slate-200"></div>
                            <div className="w-3 h-3 rounded-full bg-slate-200"></div>
                            <div className="w-3 h-3 rounded-full bg-slate-200"></div>
                        </div>
                    </div>

                    <div className="max-w-sm w-full mx-auto">
                        <div className="mb-10 text-center lg:text-left">
                            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-wider mb-4 inline-block">Welcome Back</span>
                            <h2 className="text-3xl font-bold text-slate-800 mb-2 tracking-tight">เริ่มต้นวางแผน</h2>
                            <p className="text-sm text-slate-500">กรอกชื่อของคุณเพื่อเข้าสู่ระบบจำลอง (Demo)</p>
                        </div>

                        <div className="space-y-6">
                            <div className="space-y-3 group">
                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center justify-between">
                                    <span>ชื่อผู้ใช้งาน</span>
                                    <span className="text-[10px] text-slate-400 font-normal group-focus-within:text-blue-500 transition-colors">ระบุอะไรก็ได้</span>
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                                    </div>
                                    <input
                                        className="w-full h-12 pl-11 pr-4 rounded-xl border border-slate-200 bg-white shadow-sm text-sm focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-medium text-slate-800 placeholder:text-slate-300"
                                        placeholder="เช่น สมชาย ใจดี"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && onLogin(name || "User")}
                                    />
                                </div>
                            </div>

                            <div className="pt-2">
                                <Button
                                    onClick={() => onLogin(name || "User")}
                                    className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg shadow-blue-600/30 transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                                >
                                    <span>เข้าสู่ระบบ</span>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
                                </Button>
                            </div>

                            <div className="relative py-4">
                                <div className="absolute inset-0 flex items-center">
                                    <span className="w-full border-t border-slate-100" />
                                </div>
                                <div className="relative flex justify-center text-xs uppercase">
                                    <span className="bg-white/60 px-2 text-slate-400">หรือ</span>
                                </div>
                            </div>

                            <div className="text-center">
                                <button onClick={() => onLogin("Guest")} className="text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors">
                                    เข้าใช้งานแบบ Guest Mode (ไม่ต้องกรอกชื่อ)
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Footer simple mark */}
            <div className="absolute bottom-4 text-[10px] text-slate-400 font-medium">
                Secure • Private • No Data Leaving Your Browser
            </div>
        </div>
    );
};
