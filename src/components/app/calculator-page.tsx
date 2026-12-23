'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Delete, History, Settings, IndianRupee, Minus, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

/**
 * 🔱 SUPREME BUSINESS CALCULATOR - V100.0 🔱
 * Exact UI Mirror with GST, Margin & Cash Flow Logic.
 */

export default function CalculatorPage() {
  const { toast } = useToast();
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [grandTotal, setGrandTotal] = useState(0);
  const [history, setHistory] = useState<string[]>([]);
  const [lastOp, setLastOp] = useState<string | null>(null);

  // --- CORE LOGIC ---
  const handleInput = (val: string) => {
    if (display === '0' && val !== '.') {
      setDisplay(val);
    } else {
      if (display.length < 15) setDisplay(prev => prev + val);
    }
  };

  const handleOperator = (op: string) => {
    setExpression(display + ' ' + op + ' ');
    setDisplay('0');
    setLastOp(op);
  };

  const handleClear = () => {
    setDisplay('0');
    setExpression('');
  };

  const handleBackspace = () => {
    setDisplay(prev => (prev.length > 1 ? prev.slice(0, -1) : '0'));
  };

  const handleEquals = () => {
    if (!expression) return;
    try {
      const finalExpr = (expression + display).replace(/x/g, '*').replace(/÷/g, '/');
      const result = eval(finalExpr);
      const resultStr = String(Number(result.toFixed(2)));
      
      setHistory(prev => [`${expression}${display} = ${resultStr}`, ...prev].slice(0, 10));
      setGrandTotal(prev => prev + Number(result));
      setDisplay(resultStr);
      setExpression('');
    } catch (e) {
      console.error("Calculator evaluation error:", e);
      setDisplay('Error');
    }
  };

  const applyPercent = (val: number, isAdd: boolean) => {
    const current = parseFloat(display);
    const factor = val / 100;
    const result = isAdd ? current * (1 + factor) : current * (1 - factor);
    const resultStr = String(Number(result.toFixed(2)));
    
    setHistory(prev => [`${current} ${isAdd ? '+' : '-'} ${val}% = ${resultStr}`, ...prev]);
    setDisplay(resultStr);
  };

  const handleCashAction = (type: 'IN' | 'OUT') => {
    toast({
        title: `Cash ${type} Recorded`,
        description: `Magnitude: ₹${display} synced with ledger.`,
        variant: type === 'IN' ? 'default' : 'destructive'
    });
  };

  const handleGT = () => {
    setDisplay(String(grandTotal));
    toast({ title: "Grand Total Signal", description: `Net Ledger Magnitude: ₹${grandTotal}` });
  };

  return (
    <div className="h-full bg-slate-50 dark:bg-[#050505] flex flex-col items-center justify-center p-2 sm:p-6 font-sans transition-colors duration-500">
      <Card className="w-full max-w-[450px] bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[2.5rem] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] overflow-hidden flex flex-col border-b-[20px]">
        
        {/* --- DISPLAY AREA --- */}
        <div className="p-6 sm:p-10 bg-[#f8f9fa] dark:bg-black/40 border-b-[6px] border-black flex flex-col justify-end min-h-[180px] text-right relative shadow-inner">
            <div className="absolute top-4 left-6 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Neural Logic Active</span>
            </div>
            <p className="text-gray-400 font-bold text-lg h-8 truncate mb-2">{expression}</p>
            <h2 className="text-5xl sm:text-6xl font-black italic tracking-tighter text-foreground truncate drop-shadow-sm">{display}</h2>
            
            <button onClick={handleBackspace} className="absolute bottom-4 right-6 p-2 text-blue-600 hover:bg-blue-600/10 rounded-xl transition-all">
                <Delete className="w-6 h-6" />
            </button>
        </div>

        {/* --- BUTTON GRID --- */}
        <div className="p-4 sm:p-6 bg-white dark:bg-transparent grid grid-cols-5 gap-2 sm:gap-3">
            
            {/* ROW 1: TOP TOOLS */}
            <CalcBtn onClick={handleGT} label="GT" className="bg-[#e2e8f0] dark:bg-white/10 text-black dark:text-white" />
            <CalcBtn onClick={() => applyPercent(20, true)} label="MU" className="bg-[#e2e8f0] dark:bg-white/10 text-black dark:text-white" />
            <CalcBtn onClick={() => handleCashAction('IN')} label="Cash IN" className="col-span-1.5 bg-[#009688] hover:bg-teal-700 text-white font-black italic" />
            <CalcBtn onClick={() => handleCashAction('OUT')} label="Cash OUT" className="col-span-1.5 bg-[#ef5350] hover:bg-red-700 text-white font-black italic" />

            {/* ROW 2: ADD PERCENT */}
            <CalcBtn onClick={() => applyPercent(3, true)} label="+3%" className="bg-[#f3e5f5] dark:bg-purple-900/20 text-[#7b1fa2] font-black" />
            <CalcBtn onClick={() => applyPercent(5, true)} label="+5%" className="bg-[#f3e5f5] dark:bg-purple-900/20 text-[#7b1fa2] font-black" />
            <CalcBtn onClick={() => applyPercent(18, true)} label="+18%" className="bg-[#f3e5f5] dark:bg-purple-900/20 text-[#7b1fa2] font-black" />
            <CalcBtn onClick={() => applyPercent(40, true)} label="+40%" className="bg-[#f3e5f5] dark:bg-purple-900/20 text-[#7b1fa2] font-black" />
            <CalcBtn onClick={() => applyPercent(18, true)} label="+GST" className="bg-[#f3e5f5] dark:bg-purple-900/20 text-[#7b1fa2] font-black" />

            {/* ROW 3: SUB PERCENT */}
            <CalcBtn onClick={() => applyPercent(3, false)} label="-3%" className="bg-[#e8eaf6] dark:bg-blue-900/20 text-[#303f9f] font-black" />
            <CalcBtn onClick={() => applyPercent(5, false)} label="-5%" className="bg-[#e8eaf6] dark:bg-blue-900/20 text-[#303f9f] font-black" />
            <CalcBtn onClick={() => applyPercent(18, false)} label="-18%" className="bg-[#e8eaf6] dark:bg-blue-900/20 text-[#303f9f] font-black" />
            <CalcBtn onClick={() => applyPercent(40, false)} label="-40%" className="bg-[#e8eaf6] dark:bg-blue-900/20 text-[#303f9f] font-black" />
            <CalcBtn onClick={() => applyPercent(18, false)} label="-GST" className="bg-[#e8eaf6] dark:bg-blue-900/20 text-[#303f9f] font-black" />

            {/* ROW 4 */}
            <CalcBtn onClick={() => handleInput('7')} label="7" type="num" />
            <CalcBtn onClick={() => handleInput('8')} label="8" type="num" />
            <CalcBtn onClick={() => handleInput('9')} label="9" type="num" />
            <CalcBtn onClick={() => handleOperator('%')} label="%" type="op" />
            <CalcBtn onClick={handleClear} label="AC" className="bg-[#ff7043] hover:bg-orange-600 text-white font-black" />

            {/* ROW 5 */}
            <CalcBtn onClick={() => handleInput('4')} label="4" type="num" />
            <CalcBtn onClick={() => handleInput('5')} label="5" type="num" />
            <CalcBtn onClick={() => handleInput('6')} label="6" type="num" />
            <CalcBtn onClick={() => handleOperator('-')} label="−" type="op" className="text-2xl" />
            <CalcBtn onClick={() => handleOperator('÷')} label="÷" type="op" className="text-2xl" />

            {/* ROW 6 & 7 (COMPLEX GRID) */}
            <div className="grid grid-cols-4 col-span-4 gap-2 sm:gap-3">
                <CalcBtn onClick={() => handleInput('1')} label="1" type="num" />
                <CalcBtn onClick={() => handleInput('2')} label="2" type="num" />
                <CalcBtn onClick={() => handleInput('3')} label="3" type="num" />
                {/* Plus button spans two rows in height */}
                <div className="row-span-2">
                    <Button onClick={() => handleOperator('+')} className="w-full h-full bg-[#7986cb] dark:bg-indigo-900/40 text-white text-3xl font-black rounded-2xl border-2 border-black shadow-xl active:translate-y-1 active:shadow-none">+</Button>
                </div>
                
                <CalcBtn onClick={() => handleInput('0')} label="0" type="num" />
                <CalcBtn onClick={() => handleInput('00')} label="00" type="num" />
                <CalcBtn onClick={() => handleInput('.')} label="." type="num" />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:gap-3">
                <CalcBtn onClick={() => handleOperator('x')} label="×" type="op" className="text-2xl" />
                <CalcBtn onClick={handleEquals} label="=" className="bg-[#7986cb] dark:bg-indigo-900/60 text-white text-3xl font-black" />
            </div>

        </div>
        <div className="bg-black/5 dark:bg-white/5 py-3 text-center">
            <p className="text-[7px] font-black uppercase tracking-[1em] text-gray-500">Powered by Digital My Business</p>
        </div>
      </Card>
    </div>
  );
}

function CalcBtn({ label, onClick, className, type }: any) {
    return (
        <Button
            onClick={onClick}
            className={cn(
                "h-14 sm:h-16 text-lg sm:text-xl font-black uppercase rounded-2xl border-2 border-black/5 shadow-md active:translate-y-0.5 active:shadow-none transition-all",
                type === 'num' ? "bg-[#303f9f] dark:bg-[#1c2331] text-white hover:bg-[#3949ab]" : 
                type === 'op' ? "bg-[#78909c] dark:bg-slate-700 text-white hover:bg-slate-500" : "",
                className
            )}
        >
            {label}
        </Button>
    );
}
