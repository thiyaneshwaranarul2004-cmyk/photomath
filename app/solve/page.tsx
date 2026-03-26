"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { saveToHistory } from "../history/page";

type SolveMethod = "steps" | "graph" | "visual" | "formula" | "shortcut";

const METHODS: {
  id: SolveMethod;
  emoji: string;
  title: string;
  desc: string;
  color: string;
  glow: string;
}[] = [
  { id: "steps",    emoji: "🔢", title: "Step-by-Step",     desc: "Clear numbered steps with full explanation",    color: "#0ea5e9", glow: "rgba(14,165,233,0.3)"  },
  { id: "graph",    emoji: "📈", title: "Graphically",      desc: "Interactive chart with plotted solution",       color: "#8b5cf6", glow: "rgba(139,92,246,0.3)"  },
  { id: "visual",   emoji: "🎨", title: "Visually",         desc: "Diagram or balance scale illustration",        color: "#10b981", glow: "rgba(16,185,129,0.3)"  },
  { id: "formula",  emoji: "📐", title: "Formula Method",   desc: "Direct formula substitution & simplification", color: "#f59e0b", glow: "rgba(245,158,11,0.3)"  },
  { id: "shortcut", emoji: "⚡", title: "Shortcut / Trick", desc: "Fastest trick or hack to get the answer",      color: "#ef4444", glow: "rgba(239,68,68,0.3)"   },
];

function detectProblemCategory(text: string): string {
  const t = text.toLowerCase();
  if (/\b(sin|cos|tan|cot|sec|csc)\b/.test(t)) return "trigonometry";
  if (/\b(log|ln|e\^|exp)\b/.test(t)) return "logarithm";
  if (/∫|integral|dx|dy|d\/dx|derivative|limit|lim\s/.test(t)) return "calculus";
  if (/(circle|triangle|rectangle|square|sphere|cylinder|cone|polygon|area|perimeter|volume|radius|diameter|circumference|hypotenuse|angle|π|pi)\b/.test(t)) return "geometry";
  if (/x\^2|x²|quadratic|parabola|discriminant/.test(t)) return "quadratic";
  if (/\b\d+\s*%|\bpercent|\bratio|\bproportion\b/.test(t)) return "percentage";
  if (/\b(mean|median|mode|standard deviation|variance|average)\b/.test(t)) return "statistics";
  if (/[a-w]\s*=|=\s*[a-w]|\bsolve\b|\bfind [a-w]\b/.test(t)) return "algebra";
  return "arithmetic";
}

function detectProblemType(problem: string, answer: string): string {
  const cat = detectProblemCategory(problem + " " + answer);
  const map: Record<string, string> = {
    geometry: "Geometry", quadratic: "Quadratic", algebra: "Algebra",
    trigonometry: "Trigonometry", calculus: "Calculus", logarithm: "Logarithm",
    percentage: "Percentage", statistics: "Statistics", arithmetic: "Arithmetic",
  };
  return map[cat] || "Math";
}

function extractAnswer(ans: string): number | null {
  const ansNum = ans.match(/Answer:\s*(-?\d[\d,]*\.?\d*)/i);
  if (ansNum) return parseFloat(ansNum[1].replace(/,/g, ""));
  const ansFrac = ans.match(/Answer:\s*(-?\d+)\s*\/\s*(\d+)/i);
  if (ansFrac) return parseFloat(ansFrac[1]) / parseFloat(ansFrac[2]);
  return null;
}

function extractXSolution(ans: string): number | null {
  const fracMatch = ans.match(/\bx\s*=\s*(-?\d+)\s*\/\s*(\d+)/i);
  if (fracMatch) return parseFloat(fracMatch[1]) / parseFloat(fracMatch[2]);
  const numMatch = ans.match(/\bx\s*[=≈]\s*(-?\d[\d.]*)/i);
  if (numMatch) return parseFloat(numMatch[1]);
  return extractAnswer(ans);
}

function extractBothRoots(ans: string): [number | null, number | null] {
  const matches = [...ans.matchAll(/x\s*[=≈]\s*(-?\d[\d.]*)/gi)];
  if (matches.length >= 2) return [parseFloat(matches[0][1]), parseFloat(matches[1][1])];
  if (matches.length === 1) return [parseFloat(matches[0][1]), null];
  return [null, null];
}

interface GeoParams { shape: string; radius?: number; width?: number; height?: number; base?: number; }

function extractGeoParams(problem: string): GeoParams {
  const t = problem.toLowerCase();
  if (/circle/.test(t)) {
    const r = problem.match(/r\s*=?\s*(\d+\.?\d*)/i);
    return { shape: "circle", radius: r ? parseFloat(r[1]) : undefined };
  }
  if (/rectangle/.test(t)) {
    const nums = problem.match(/(\d+\.?\d*)/g)?.map(Number) ?? [];
    return { shape: "rectangle", width: nums[0], height: nums[1] };
  }
  if (/triangle/.test(t)) {
    const base = problem.match(/base\s*=?\s*(\d+\.?\d*)/i);
    const ht   = problem.match(/height\s*=?\s*(\d+\.?\d*)/i);
    const nums = problem.match(/(\d+\.?\d*)/g)?.map(Number) ?? [];
    return { shape: "triangle", base: base ? parseFloat(base[1]) : nums[0], height: ht ? parseFloat(ht[1]) : nums[1] };
  }
  if (/square/.test(t)) {
    const s = problem.match(/(\d+\.?\d*)/);
    return { shape: "square", width: s ? parseFloat(s[1]) : undefined };
  }
  return { shape: "generic" };
}

function parseLinear(eq: string): { m: number; b: number } | null {
  try {
    const s = eq.replace(/\s/g, "").replace(/×/g, "*");
    const m1 = s.match(/^([+\-]?\d*\.?\d*)\*?x([+\-]\d*\.?\d*)=([+\-]?\d*\.?\d*)$/);
    const m2 = s.match(/^([+\-]?\d*\.?\d*)\*?x=([+\-]?\d*\.?\d*)$/);
    const pc = (v: string) => v===""||v==="+"?1:v==="-"?-1:parseFloat(v);
    if (m1) return { m: pc(m1[1]), b: parseFloat(m1[2]) - parseFloat(m1[3]||"0") };
    if (m2) return { m: pc(m2[1]), b: -(parseFloat(m2[2]||"0")) };
    return null;
  } catch { return null; }
}

// ── GRAPH VIEW ────────────────────────────────────────────────────────────────
function GraphView({ equation, answer, category }: { equation: string; answer: string; category: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.offsetWidth || 600;
    const h = 340;
    canvas.width  = w * window.devicePixelRatio;
    canvas.height = h * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.fillStyle = "#f8fbff"; ctx.fillRect(0, 0, w, h);
    if (category === "geometry")          drawGeometryGraph(ctx, w, h, equation, answer);
    else if (category === "quadratic")    drawQuadraticGraph(ctx, w, h, equation, answer);
    else if (category === "trigonometry") drawTrigGraph(ctx, w, h, equation, answer);
    else if (["percentage","arithmetic","statistics"].includes(category)) drawBarGraph(ctx, w, h, equation, answer);
    else drawLinearGraph(ctx, w, h, equation, answer);
  }, [equation, answer, category]);

  return (
    <div style={{ padding: "20px 24px", background: "#f8fbff", borderTop: "2px solid #ede9fe" }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: "#8b5cf6", marginBottom: 12 }}>Interactive Graph</div>
      <div style={{ borderRadius: 16, overflow: "hidden", border: "2px solid rgba(139,92,246,0.15)", background: "white" }}>
        <canvas ref={canvasRef} style={{ width: "100%", height: 340, display: "block" }} />
      </div>
    </div>
  );
}

function drawAxes(ctx: CanvasRenderingContext2D, w: number, h: number, cx: number, cy: number, scale: number) {
  const nr = Math.ceil(cx/scale)+1;
  ctx.strokeStyle="rgba(56,189,248,0.12)"; ctx.lineWidth=1;
  for(let i=-nr;i<=nr;i++){
    ctx.beginPath();ctx.moveTo(cx+i*scale,0);ctx.lineTo(cx+i*scale,h);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,cy-i*scale);ctx.lineTo(w,cy-i*scale);ctx.stroke();
  }
  ctx.strokeStyle="rgba(14,165,233,0.5)";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(0,cy);ctx.lineTo(w,cy);ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx,0);ctx.lineTo(cx,h);ctx.stroke();
  ctx.fillStyle="rgba(14,165,233,0.5)";
  ctx.beginPath();ctx.moveTo(w-4,cy);ctx.lineTo(w-12,cy-5);ctx.lineTo(w-12,cy+5);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(cx,4);ctx.lineTo(cx-5,12);ctx.lineTo(cx+5,12);ctx.closePath();ctx.fill();
  ctx.fillStyle="#94a3b8";ctx.font="11px Plus Jakarta Sans,sans-serif";
  for(let i=-nr+1;i<=nr-1;i++){
    if(i===0)continue;
    ctx.textAlign="center";ctx.fillText(String(i),cx+i*scale,cy+16);
    ctx.textAlign="right";ctx.fillText(String(-i),cx-8,cy-i*scale+4);
  }
  ctx.fillStyle="#64748b";ctx.font="bold 13px Plus Jakarta Sans,sans-serif";
  ctx.textAlign="center";ctx.fillText("x",w-8,cy-10);
  ctx.textAlign="left";ctx.fillText("y",cx+8,16);
}

function drawLinearGraph(ctx: CanvasRenderingContext2D, w: number, h: number, equation: string, answer: string) {
  const cx=w/2,cy=h/2,scale=45;
  const toX=(x:number)=>cx+x*scale;
  const toY=(y:number)=>cy-y*scale;
  drawAxes(ctx,w,h,cx,cy,scale);
  const linear=parseLinear(equation);
  const xSol=extractXSolution(answer);
  if(linear){
    const{m,b}=linear;
    ctx.strokeStyle="#8b5cf6";ctx.lineWidth=2.5;
    ctx.shadowColor="rgba(139,92,246,0.3)";ctx.shadowBlur=6;
    ctx.beginPath();
    ctx.moveTo(0,toY(m*((0-cx)/scale)+b));
    ctx.lineTo(w,toY(m*((w-cx)/scale)+b));
    ctx.stroke();ctx.shadowBlur=0;
    const yiPy=toY(b);
    if(yiPy>8&&yiPy<h-8){
      ctx.fillStyle="#0ea5e9";ctx.beginPath();ctx.arc(toX(0),yiPy,6,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="white";ctx.beginPath();ctx.arc(toX(0),yiPy,3,0,Math.PI*2);ctx.fill();
    }
  }
  if(xSol!==null){
    const px=toX(xSol),py=toY(0);
    const g=ctx.createRadialGradient(px,py,0,px,py,20);
    g.addColorStop(0,"rgba(139,92,246,0.4)");g.addColorStop(1,"rgba(139,92,246,0)");
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(px,py,20,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#8b5cf6";ctx.beginPath();ctx.arc(px,py,7,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="white";ctx.beginPath();ctx.arc(px,py,3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#8b5cf6";ctx.font="bold 12px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText(`x = ${Number.isInteger(xSol)?xSol:xSol.toFixed(3)}`,px,py-16);
  }
  if(!linear&&xSol===null){
    ctx.fillStyle="#94a3b8";ctx.font="13px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText("Graph available for linear equations",w/2,h/2);
  }
}

function drawQuadraticGraph(ctx: CanvasRenderingContext2D, w: number, h: number, equation: string, answer: string) {
  const cx=w/2,cy=h/2,scale=45;
  const toX=(x:number)=>cx+x*scale;
  const toY=(y:number)=>cy-y*scale;
  drawAxes(ctx,w,h,cx,cy,scale);
  const eq=equation.replace(/\s/g,"").replace(/x²/g,"x^2");
  let a=1,b=0,c=0;
  const aM=eq.match(/^([+\-]?\d*\.?\d*)x\^2/);
  if(aM){const v=aM[1];a=v===""||v==="+"?1:v==="-"?-1:parseFloat(v);}
  const bM=eq.match(/x\^2([+\-]\d*\.?\d*)x/);if(bM)b=parseFloat(bM[1]);
  const cM=eq.match(/x([+\-]\d+\.?\d*)=/);if(cM)c=parseFloat(cM[1]);
  const rM=eq.match(/=([+\-]?\d+\.?\d*)$/);if(rM)c=c-parseFloat(rM[1]);
  ctx.strokeStyle="#8b5cf6";ctx.lineWidth=2.5;
  ctx.shadowColor="rgba(139,92,246,0.3)";ctx.shadowBlur=8;
  ctx.beginPath();let started=false;
  for(let px=0;px<=w;px+=2){
    const x=(px-cx)/scale,y=a*x*x+b*x+c,py=toY(y);
    if(!started){ctx.moveTo(px,py);started=true;}else ctx.lineTo(px,py);
  }
  ctx.stroke();ctx.shadowBlur=0;
  const vx=-b/(2*a),vy=a*vx*vx+b*vx+c;
  ctx.fillStyle="#f59e0b";ctx.beginPath();ctx.arc(toX(vx),toY(vy),8,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="white";ctx.beginPath();ctx.arc(toX(vx),toY(vy),3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#f59e0b";ctx.font="bold 11px Plus Jakarta Sans,sans-serif";
  ctx.textAlign="center";ctx.fillText(`vertex (${vx.toFixed(1)},${vy.toFixed(1)})`,toX(vx),toY(vy)-14);
  const[r1,r2]=extractBothRoots(answer);
  [r1,r2].forEach(r=>{
    if(r===null)return;
    ctx.fillStyle="#8b5cf6";ctx.beginPath();ctx.arc(toX(r),toY(0),7,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="white";ctx.beginPath();ctx.arc(toX(r),toY(0),3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#8b5cf6";ctx.font="bold 11px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText(`(${r.toFixed(2)},0)`,toX(r),toY(0)-14);
  });
}

function drawGeometryGraph(ctx: CanvasRenderingContext2D, w: number, h: number, equation: string, answer: string) {
  const geo=extractGeoParams(equation);
  const ansVal=extractAnswer(answer);
  const cx=w/2,cy=h/2;
  ctx.fillStyle="#f8fbff";ctx.fillRect(0,0,w,h);
  if(geo.shape==="circle"&&geo.radius!==undefined){
    const r=geo.radius,pixelR=Math.min(cy*0.65,(w*0.65)/2);
    ctx.strokeStyle="rgba(56,189,248,0.1)";ctx.lineWidth=1;
    for(let gr=1;gr<=Math.ceil(r*1.5);gr++){ctx.beginPath();ctx.arc(cx,cy,gr*(pixelR/r),0,Math.PI*2);ctx.stroke();}
    const g=ctx.createRadialGradient(cx-pixelR*0.25,cy-pixelR*0.25,0,cx,cy,pixelR);
    g.addColorStop(0,"rgba(147,197,253,0.55)");g.addColorStop(1,"rgba(56,189,248,0.18)");
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,pixelR,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#0ea5e9";ctx.lineWidth=3;ctx.beginPath();ctx.arc(cx,cy,pixelR,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle="#0369a1";ctx.beginPath();ctx.arc(cx,cy,5,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#0369a1";ctx.lineWidth=2;ctx.setLineDash([6,4]);
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+pixelR,cy);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle="#0369a1";ctx.font="bold 14px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText(`r = ${r}`,cx+pixelR/2,cy-10);
    if(ansVal!==null){
      ctx.fillStyle="#0c4a6e";ctx.font="bold 15px Plus Jakarta Sans,sans-serif";
      ctx.textAlign="center";ctx.fillText(`Area = π × ${r}² = ${ansVal.toFixed(2)}`,cx,h-24);
    }
    ctx.fillStyle="#7dd3fc";ctx.font="12px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText(`C = 2π × ${r} = ${(2*Math.PI*r).toFixed(2)}`,cx,h-8);
  } else if(geo.shape==="triangle"&&geo.base!==undefined&&geo.height!==undefined){
    const base=geo.base,ht=geo.height;
    const sf=Math.min((w*0.6)/base,(h*0.55)/ht);
    const pB=base*sf,pH=ht*sf,x0=cx-pB/2,y0=cy+pH/2;
    const g=ctx.createLinearGradient(x0,y0-pH,x0,y0);
    g.addColorStop(0,"rgba(147,197,253,0.5)");g.addColorStop(1,"rgba(56,189,248,0.2)");
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x0+pB,y0);ctx.lineTo(x0+pB/2,y0-pH);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#0ea5e9";ctx.lineWidth=3;ctx.stroke();
    ctx.strokeStyle="#0369a1";ctx.lineWidth=1.5;ctx.setLineDash([5,4]);
    ctx.beginPath();ctx.moveTo(cx,y0);ctx.lineTo(cx,y0-pH);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle="#0369a1";ctx.font="bold 13px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText(`base = ${base}`,cx,y0+18);
    ctx.textAlign="left";ctx.fillText(`h = ${ht}`,cx+8,y0-pH/2);
    if(ansVal!==null){ctx.fillStyle="#0c4a6e";ctx.font="bold 14px Plus Jakarta Sans,sans-serif";ctx.textAlign="center";ctx.fillText(`Area = ½ × ${base} × ${ht} = ${ansVal.toFixed(2)}`,cx,h-16);}
  } else if((geo.shape==="rectangle"||geo.shape==="square")&&geo.width!==undefined){
    const bw=geo.width,bh=geo.height??geo.width,sf=Math.min((w*0.6)/bw,(h*0.55)/bh);
    const pw=bw*sf,ph=bh*sf,rx=cx-pw/2,ry=cy-ph/2;
    const g=ctx.createLinearGradient(rx,ry,rx+pw,ry+ph);
    g.addColorStop(0,"rgba(147,197,253,0.5)");g.addColorStop(1,"rgba(56,189,248,0.2)");
    ctx.fillStyle=g;ctx.fillRect(rx,ry,pw,ph);
    ctx.strokeStyle="#0ea5e9";ctx.lineWidth=3;ctx.strokeRect(rx,ry,pw,ph);
    ctx.fillStyle="#0369a1";ctx.font="bold 13px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText(`${bw}`,cx,ry-8);
    ctx.textAlign="left";ctx.fillText(`${bh}`,rx+pw+8,cy);
    if(ansVal!==null){ctx.fillStyle="#0c4a6e";ctx.font="bold 14px Plus Jakarta Sans,sans-serif";ctx.textAlign="center";ctx.fillText(`Area = ${bw} × ${bh} = ${ansVal.toFixed(2)}`,cx,h-16);}
  } else {
    ctx.fillStyle="#94a3b8";ctx.font="14px Plus Jakarta Sans,sans-serif";ctx.textAlign="center";ctx.fillText("Geometry Problem",w/2,h/2-16);
    if(ansVal!==null){ctx.fillStyle="#0ea5e9";ctx.font="bold 18px Plus Jakarta Sans,sans-serif";ctx.textAlign="center";ctx.fillText(`Answer: ${ansVal}`,w/2,h/2+16);}
  }
}

function drawTrigGraph(ctx: CanvasRenderingContext2D, w: number, h: number, equation: string, answer: string) {
  const ansVal=extractAnswer(answer)??extractXSolution(answer)??0;
  const cx=w/2,cy=h/2,R=Math.min(cx,cy)*0.72;
  ctx.fillStyle="#f8fbff";ctx.fillRect(0,0,w,h);
  ctx.strokeStyle="rgba(56,189,248,0.1)";ctx.lineWidth=1;
  [0.25,0.5,0.75,1].forEach(s=>{ctx.beginPath();ctx.arc(cx,cy,R*s,0,Math.PI*2);ctx.stroke();});
  ctx.strokeStyle="rgba(14,165,233,0.35)";ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(cx-R-20,cy);ctx.lineTo(cx+R+20,cy);ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx,cy-R-20);ctx.lineTo(cx,cy+R+20);ctx.stroke();
  ctx.strokeStyle="#0ea5e9";ctx.lineWidth=2.5;
  ctx.shadowColor="rgba(14,165,233,0.3)";ctx.shadowBlur=8;
  ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;
  const eq=equation.toLowerCase();
  const aM=equation.match(/(\d+\.?\d*)\s*°?/);
  const deg=aM?parseFloat(aM[1]):30;
  const rad=deg*Math.PI/180;
  const isCos=/cos/.test(eq);
  const px=cx+R*Math.cos(rad),py=cy-R*Math.sin(rad);
  ctx.strokeStyle="rgba(245,158,11,0.6)";ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(cx,cy,R*0.22,0,-rad,true);ctx.stroke();
  ctx.fillStyle="#f59e0b";ctx.font="bold 13px Plus Jakarta Sans,sans-serif";
  ctx.textAlign="left";ctx.fillText(`${deg}°`,cx+R*0.26,cy-R*0.08);
  ctx.strokeStyle="#8b5cf6";ctx.lineWidth=2.5;ctx.setLineDash([]);
  ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(px,py);ctx.stroke();
  if(!isCos){
    ctx.strokeStyle="#ef4444";ctx.lineWidth=2;ctx.setLineDash([5,4]);
    ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px,cy);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle="#ef4444";ctx.font="bold 12px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText(`sin(${deg}°) = ${ansVal.toFixed(4)}`,cx,cy+R+28);
  } else {
    ctx.strokeStyle="#10b981";ctx.lineWidth=2;ctx.setLineDash([5,4]);
    ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(cx,py);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle="#10b981";ctx.font="bold 12px Plus Jakarta Sans,sans-serif";
    ctx.textAlign="center";ctx.fillText(`cos(${deg}°) = ${ansVal.toFixed(4)}`,cx,cy+R+28);
  }
  ctx.fillStyle="#8b5cf6";ctx.beginPath();ctx.arc(px,py,8,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="white";ctx.beginPath();ctx.arc(px,py,3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#0c4a6e";ctx.font="bold 11px Plus Jakarta Sans,sans-serif";
  ctx.textAlign=px>cx?"left":"right";
  ctx.fillText(`(${Math.cos(rad).toFixed(2)}, ${Math.sin(rad).toFixed(2)})`,px+(px>cx?10:-10),py-10);
  ctx.fillStyle="#94a3b8";ctx.font="11px Plus Jakarta Sans,sans-serif";
  ctx.textAlign="center";ctx.fillText("1",cx+R+8,cy-6);ctx.fillText("-1",cx-R-10,cy-6);
  ctx.fillText("1",cx+4,cy-R-8);ctx.fillText("-1",cx+4,cy+R+12);
  ctx.fillStyle="#0c4a6e";ctx.font="bold 14px Plus Jakarta Sans,sans-serif";
  ctx.textAlign="center";ctx.fillText(`Unit Circle — ${equation}`,cx,20);
}

function drawBarGraph(ctx: CanvasRenderingContext2D, w: number, h: number, equation: string, answer: string) {
  const ansVal=extractAnswer(answer)??extractXSolution(answer)??0;
  ctx.fillStyle="#f8fbff";ctx.fillRect(0,0,w,h);
  const nums=equation.match(/\d+\.?\d*/g)?.map(Number)??[];
  const pM=equation.match(/(\d+\.?\d*)\s*%/);
  let total=100,part=ansVal,pct=ansVal;
  if(pM&&nums.length>=2){pct=parseFloat(pM[1]);total=nums.find(n=>n!==pct)??100;part=ansVal;}
  else if(nums.length>=1){total=Math.max(...nums,ansVal);part=ansVal;pct=(part/total)*100;}
  const barH=48,barY=h/2-barH/2-20,barLeft=50,barRight=w-50,barW=barRight-barLeft;
  const filledW=Math.min((pct/100)*barW,barW);
  ctx.fillStyle="#e2e8f0";
  ctx.beginPath();ctx.roundRect?.(barLeft,barY,barW,barH,24);ctx.fill();
  const g=ctx.createLinearGradient(barLeft,0,barLeft+filledW,0);
  g.addColorStop(0,"#38bdf8");g.addColorStop(0.5,"#0ea5e9");g.addColorStop(1,"#0284c7");
  ctx.fillStyle=g;ctx.shadowColor="rgba(14,165,233,0.4)";ctx.shadowBlur=12;
  ctx.beginPath();ctx.roundRect?.(barLeft,barY,filledW,barH,24);ctx.fill();ctx.shadowBlur=0;
  if(filledW>55){ctx.fillStyle="white";ctx.font="bold 16px Plus Jakarta Sans,sans-serif";ctx.textAlign="center";ctx.fillText(`${pct.toFixed(1)}%`,barLeft+filledW/2,barY+barH/2+6);}
  ctx.fillStyle="#64748b";ctx.font="bold 12px Plus Jakarta Sans,sans-serif";
  ctx.textAlign="center";ctx.fillText("0",barLeft,barY+barH+20);ctx.fillText(String(total),barRight,barY+barH+20);
  ctx.strokeStyle="#0369a1";ctx.lineWidth=2;ctx.setLineDash([4,3]);
  ctx.beginPath();ctx.moveTo(barLeft+filledW,barY-8);ctx.lineTo(barLeft+filledW,barY+barH+8);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle="#0369a1";ctx.font="bold 12px Plus Jakarta Sans,sans-serif";ctx.textAlign="center";ctx.fillText(String(part),barLeft+filledW,barY+barH+20);
  ctx.fillStyle="#0c4a6e";ctx.font="bold 15px Plus Jakarta Sans,sans-serif";ctx.textAlign="center";
  ctx.fillText(`${part} out of ${total}  =  ${pct.toFixed(1)}%`,w/2,barY-20);
  ctx.fillStyle="#94a3b8";ctx.font="11px Plus Jakarta Sans,sans-serif";
  ctx.textAlign="left";ctx.fillText("0%",barLeft,barY+barH+36);
  ctx.textAlign="right";ctx.fillText("100%",barRight,barY+barH+36);
  ctx.fillStyle="#0ea5e9";ctx.font="bold 16px Plus Jakarta Sans,sans-serif";ctx.textAlign="center";
  ctx.fillText(`✅  Answer = ${part}`,w/2,barY+barH+68);
}

// ── VISUAL VIEW ───────────────────────────────────────────────────────────────
function VisualView({ equation, answer, category }: { equation: string; answer: string; category: string }) {
  if (category==="geometry")     return <GeometryVisual  equation={equation} answer={answer}/>;
  if (category==="quadratic")    return <QuadraticVisual equation={equation} answer={answer}/>;
  if (category==="trigonometry") return <TrigVisual      equation={equation} answer={answer}/>;
  if (["percentage","arithmetic","statistics"].includes(category)) return <PercentageVisual equation={equation} answer={answer}/>;
  return <AlgebraVisual equation={equation} answer={answer}/>;
}

function GeometryVisual({ equation, answer }: { equation: string; answer: string }) {
  const geo=extractGeoParams(equation);
  const ansVal=extractAnswer(answer);
  const rows: { label: string; value: string; color: string; bg: string }[]=[];
  if(geo.shape==="circle"&&geo.radius!==undefined){
    const r=geo.radius;
    rows.push({label:"Formula",    value:"A = π × r²",                       color:"#0369a1",bg:"#e0f2fe"});
    rows.push({label:"Substitute", value:`A = π × ${r}²`,                    color:"#0369a1",bg:"#e0f2fe"});
    rows.push({label:"Simplify",   value:`A = π × ${r*r}`,                   color:"#0369a1",bg:"#dbeafe"});
    rows.push({label:"✅ Answer",  value:`A ≈ ${ansVal?.toFixed(4)??"?"}`,   color:"#065f46",bg:"#d1fae5"});
  } else if(geo.shape==="triangle"&&geo.base!==undefined&&geo.height!==undefined){
    rows.push({label:"Formula",    value:"A = ½ × base × height",                color:"#0369a1",bg:"#e0f2fe"});
    rows.push({label:"Substitute", value:`A = ½ × ${geo.base} × ${geo.height}`,  color:"#0369a1",bg:"#e0f2fe"});
    rows.push({label:"Simplify",   value:`A = ${0.5*geo.base*geo.height}`,        color:"#0369a1",bg:"#dbeafe"});
    rows.push({label:"✅ Answer",  value:`A = ${ansVal?.toFixed(2)??"?"}`,        color:"#065f46",bg:"#d1fae5"});
  } else {
    rows.push({label:"Problem",  value:equation,                    color:"#0369a1",bg:"#e0f2fe"});
    rows.push({label:"✅ Answer",value:ansVal?.toString()??answer,  color:"#065f46",bg:"#d1fae5"});
  }
  return (
    <div style={{padding:"20px 24px",background:"#f8fbff",borderTop:"2px solid #d1fae5"}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.12em",textTransform:"uppercase",color:"#10b981",marginBottom:16}}>Formula Walkthrough</div>
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        {rows.map((row,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:16}}>
            <div style={{width:110,fontSize:11,fontWeight:800,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.07em",flexShrink:0}}>{row.label}</div>
            <div style={{flex:1,background:row.bg,border:`2px solid ${row.color}33`,borderRadius:14,padding:"14px 20px",fontSize:18,fontWeight:800,color:row.color}}>{row.value}</div>
          </div>
        ))}
      </div>
      <NumberLine answer={answer} category="geometry"/>
    </div>
  );
}

function QuadraticVisual({ equation, answer }: { equation: string; answer: string }) {
  const[r1,r2]=extractBothRoots(answer);
  const rows: { label: string; value: string; color: string; bg: string }[]=[
    {label:"Equation",value:equation,           color:"#0369a1",bg:"#e0f2fe"},
    {label:"Method",  value:"Quadratic formula",color:"#7c3aed",bg:"#ede9fe"},
  ];
  if(r1!==null)rows.push({label:"Root 1",value:`x = ${r1}`,color:"#065f46",bg:"#d1fae5"});
  if(r2!==null)rows.push({label:"Root 2",value:`x = ${r2}`,color:"#065f46",bg:"#d1fae5"});
  return (
    <div style={{padding:"20px 24px",background:"#f8fbff",borderTop:"2px solid #d1fae5"}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.12em",textTransform:"uppercase",color:"#10b981",marginBottom:16}}>Quadratic Solution</div>
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        {rows.map((row,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:16}}>
            <div style={{width:90,fontSize:11,fontWeight:800,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.07em",flexShrink:0}}>{row.label}</div>
            <div style={{flex:1,background:row.bg,border:`2px solid ${row.color}33`,borderRadius:14,padding:"14px 20px",fontSize:18,fontWeight:800,color:row.color}}>{row.value}</div>
          </div>
        ))}
      </div>
      <NumberLine answer={answer} category="quadratic"/>
    </div>
  );
}

function TrigVisual({ equation, answer }: { equation: string; answer: string }) {
  const ansVal=extractAnswer(answer)??extractXSolution(answer);
  const aM=equation.match(/(\d+\.?\d*)/);
  const deg=aM?parseFloat(aM[1]):0;
  const rad=(deg*Math.PI/180).toFixed(4);
  const eq=equation.toLowerCase();
  const fn=eq.includes("cos")?"cos":eq.includes("tan")?"tan":"sin";
  const known: Record<string,Record<string,string>>={
    sin:{"0":"0","30":"1/2","45":"√2/2","60":"√3/2","90":"1","180":"0"},
    cos:{"0":"1","30":"√3/2","45":"√2/2","60":"1/2","90":"0","180":"-1"},
    tan:{"0":"0","30":"1/√3","45":"1","60":"√3","90":"undefined","180":"0"},
  };
  const exact=known[fn]?.[String(deg)]??"—";
  const rows: { label: string; value: string; color: string; bg: string }[]=[
    {label:"Expression",value:equation,                                       color:"#0369a1",bg:"#e0f2fe"},
    {label:"Angle",     value:`${deg}° = ${rad} radians`,                    color:"#7c3aed",bg:"#ede9fe"},
    {label:"Exact",     value:`${fn}(${deg}°) = ${exact}`,                   color:"#0369a1",bg:"#dbeafe"},
    {label:"✅ Decimal",value:`${fn}(${deg}°) ≈ ${ansVal?.toFixed(6)??"?"}`, color:"#065f46",bg:"#d1fae5"},
  ];
  return (
    <div style={{padding:"20px 24px",background:"#f8fbff",borderTop:"2px solid #d1fae5"}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.12em",textTransform:"uppercase",color:"#10b981",marginBottom:16}}>Trigonometry Walkthrough</div>
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        {rows.map((row,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:16}}>
            <div style={{width:110,fontSize:11,fontWeight:800,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.07em",flexShrink:0}}>{row.label}</div>
            <div style={{flex:1,background:row.bg,border:`2px solid ${row.color}33`,borderRadius:14,padding:"14px 20px",fontSize:17,fontWeight:800,color:row.color}}>{row.value}</div>
          </div>
        ))}
      </div>
      <NumberLine answer={answer} category="trigonometry"/>
    </div>
  );
}

function PercentageVisual({ equation, answer }: { equation: string; answer: string }) {
  const ansVal=extractAnswer(answer)??extractXSolution(answer)??0;
  const nums=equation.match(/\d+\.?\d*/g)?.map(Number)??[];
  const pM=equation.match(/(\d+\.?\d*)\s*%/);
  const pct=pM?parseFloat(pM[1]):((ansVal/(Math.max(...nums)||100))*100);
  const total=nums.find(n=>n!==pct&&n>pct)??100;
  const part=ansVal,remaining=total-part;
  const filledPct=Math.min((part/total)*100,100);
  const rows: { label: string; value: string; color: string; bg: string }[]=[
    {label:"Problem",   value:equation,                           color:"#0369a1",bg:"#e0f2fe"},
    {label:"Formula",   value:`(${pct}/100) × ${total}`,         color:"#7c3aed",bg:"#ede9fe"},
    {label:"Part",      value:`${part} out of ${total}`,         color:"#0369a1",bg:"#dbeafe"},
    {label:"Remaining", value:`${total} - ${part} = ${remaining}`,color:"#b45309",bg:"#fef3c7"},
    {label:"✅ Answer", value:`${part}  (${pct}% of ${total})`,  color:"#065f46",bg:"#d1fae5"},
  ];
  return (
    <div style={{padding:"20px 24px",background:"#f8fbff",borderTop:"2px solid #d1fae5"}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.12em",textTransform:"uppercase",color:"#10b981",marginBottom:16}}>Percentage Breakdown</div>
      <div style={{marginBottom:20}}>
        <div style={{height:36,borderRadius:18,background:"#e2e8f0",overflow:"hidden",marginBottom:8}}>
          <div style={{height:"100%",width:`${filledPct}%`,background:"linear-gradient(90deg,#38bdf8,#0284c7)",borderRadius:18,display:"flex",alignItems:"center",justifyContent:"center"}}>
            {filledPct>15&&<span style={{color:"white",fontWeight:800,fontSize:13}}>{pct}%</span>}
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"#94a3b8",fontWeight:700}}>
          <span>0</span>
          <span style={{color:"#0ea5e9",fontWeight:800}}>{part} ← answer</span>
          <span>{total}</span>
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {rows.map((row,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:16}}>
            <div style={{width:100,fontSize:11,fontWeight:800,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.07em",flexShrink:0}}>{row.label}</div>
            <div style={{flex:1,background:row.bg,border:`2px solid ${row.color}33`,borderRadius:14,padding:"12px 18px",fontSize:16,fontWeight:800,color:row.color}}>{row.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AlgebraVisual({ equation, answer }: { equation: string; answer: string }) {
  const xSol=extractXSolution(answer);
  const linear=parseLinear(equation);
  const steps: { left: string; right: string; label: string }[]=[];
  if(linear){
    const{m,b}=linear;
    const bStr=b>0?`+ ${b}`:b<0?`- ${Math.abs(b)}`:"";
    steps.push({left:`${m===1?"":m===-1?"-":m}x ${bStr}`.trim(),right:"0",label:"Original equation"});
    if(b!==0)steps.push({left:`${m}x`,right:String(-b),label:`Subtract ${b} from both sides`});
    if(xSol!==null)steps.push({left:"x",right:Number.isInteger(xSol)?String(xSol):xSol.toFixed(4),label:`Divide both sides by ${m}`});
  } else {
    steps.push({left:equation,right:"?",label:"Original equation"});
    if(xSol!==null)steps.push({left:"x",right:String(xSol),label:"Solution"});
  }
  const colors=["#e0f2fe","#ede9fe","#dcfce7"];
  const borders=["#38bdf8","#8b5cf6","#10b981"];
  return (
    <div style={{padding:"20px 24px",background:"#f8fbff",borderTop:"2px solid #d1fae5"}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.12em",textTransform:"uppercase",color:"#10b981",marginBottom:16}}>Visual Balance Diagram</div>
      <div style={{display:"flex",flexDirection:"column",gap:16}}>
        {steps.map((step,i)=>(
          <div key={i} style={{animation:`riseUp 0.4s ${i*0.12}s cubic-bezier(0.22,1,0.36,1) both`}}>
            <div style={{fontSize:11,color:"#94a3b8",fontWeight:700,marginBottom:8,textTransform:"uppercase",letterSpacing:"0.08em"}}>Step {i+1} — {step.label}</div>
            <div style={{display:"flex",alignItems:"center",gap:12}}>
              <div style={{flex:1,background:colors[i%3],border:`2px solid ${borders[i%3]}`,borderRadius:16,padding:"16px 20px",textAlign:"center",fontSize:20,fontWeight:800,color:"#0c4a6e",minHeight:60,display:"flex",alignItems:"center",justifyContent:"center"}}>{step.left}</div>
              <div style={{flexShrink:0,textAlign:"center",width:44}}>
                <div style={{fontSize:24}}>⚖️</div>
                <div style={{fontSize:13,fontWeight:800,color:"#94a3b8",marginTop:2}}>=</div>
              </div>
              <div style={{flex:1,background:colors[i%3],border:`2px solid ${borders[i%3]}`,borderRadius:16,padding:"16px 20px",textAlign:"center",fontSize:20,fontWeight:800,color:"#0c4a6e",minHeight:60,display:"flex",alignItems:"center",justifyContent:"center"}}>{step.right}</div>
            </div>
          </div>
        ))}
      </div>
      <NumberLine answer={answer} category="algebra"/>
    </div>
  );
}

// ── NUMBER LINE ───────────────────────────────────────────────────────────────
function NumberLine({ answer, category }: { answer: string; category: string }) {
  const ansVal=extractAnswer(answer);
  const xSol=extractXSolution(answer);
  const value=ansVal??xSol;
  if(value===null)return null;
  const solVal=value;

  // Geometry → animated magnitude bar — fills 100%
  if(category==="geometry"){
    return (
      <div style={{marginTop:24}}>
        <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.12em",textTransform:"uppercase",color:"#10b981",marginBottom:12}}>Result Magnitude</div>
        <div style={{background:"white",borderRadius:16,border:"2px solid rgba(16,185,129,0.2)",padding:"22px 28px"}}>
          <div style={{height:20,borderRadius:10,background:"#e2e8f0",overflow:"hidden",marginBottom:10}}>
            <div style={{height:"100%",borderRadius:10,width:"100%",background:"linear-gradient(90deg,#34d399,#10b981,#059669)",boxShadow:"0 2px 8px rgba(16,185,129,0.4)",animation:"growBar 1s cubic-bezier(0.22,1,0.36,1) both"}}/>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"#94a3b8",fontWeight:600,marginBottom:14}}>
            <span>0</span>
            <span>{(solVal*0.25).toFixed(1)}</span>
            <span>{(solVal*0.5).toFixed(1)}</span>
            <span>{(solVal*0.75).toFixed(1)}</span>
            <span style={{color:"#10b981",fontWeight:800}}>{solVal.toFixed(2)}</span>
          </div>
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10}}>
            <div style={{width:14,height:14,borderRadius:"50%",background:"#10b981",border:"3px solid #065f46",flexShrink:0}}/>
            <span style={{fontSize:15,fontWeight:800,color:"#065f46"}}>Result = {solVal.toFixed(4)} sq units</span>
          </div>
        </div>
        <style>{`@keyframes growBar{from{width:0}to{width:100%}}`}</style>
      </div>
    );
  }

  // Trig / percentage / arithmetic → clean answer pill only
  if(["trigonometry","percentage","arithmetic","statistics","logarithm","calculus"].includes(category)){
    return (
      <div style={{marginTop:20,background:"white",borderRadius:16,border:"2px solid rgba(16,185,129,0.2)",padding:"18px 24px",display:"flex",alignItems:"center",gap:14}}>
        <div style={{width:18,height:18,borderRadius:"50%",background:"#10b981",border:"3px solid #065f46",flexShrink:0}}/>
        <span style={{fontSize:16,fontWeight:800,color:"#065f46"}}>Answer = {solVal}</span>
      </div>
    );
  }

  // Large values > 20
  if(Math.abs(solVal)>20){
    return (
      <div style={{marginTop:24}}>
        <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.12em",textTransform:"uppercase",color:"#10b981",marginBottom:12}}>Answer on Number Line</div>
        <div style={{background:"white",borderRadius:16,border:"2px solid rgba(16,185,129,0.2)",padding:"20px 28px"}}>
          <div style={{position:"relative",height:60}}>
            <div style={{position:"absolute",top:"38%",left:"5%",right:"5%",height:3,background:"linear-gradient(90deg,#94a3b8,#10b981,#94a3b8)",borderRadius:3}}/>
            <div style={{position:"absolute",left:"5%",top:"28%",textAlign:"center",transform:"translateX(-50%)"}}>
              <div style={{width:10,height:10,borderRadius:"50%",background:"#cbd5e1",margin:"0 auto"}}/>
              <div style={{fontSize:11,color:"#94a3b8",fontWeight:600,marginTop:6}}>0</div>
            </div>
            <div style={{position:"absolute",left:"47%",top:"28%",textAlign:"center",transform:"translateX(-50%)"}}>
              <div style={{width:8,height:8,borderRadius:"50%",background:"#cbd5e1",margin:"0 auto"}}/>
              <div style={{fontSize:10,color:"#94a3b8",fontWeight:600,marginTop:6}}>{(solVal/2).toFixed(1)}</div>
            </div>
            <div style={{position:"absolute",left:"90%",top:"20%",textAlign:"center",transform:"translateX(-50%)"}}>
              <div style={{width:16,height:16,borderRadius:"50%",background:"#10b981",border:"3px solid #065f46",margin:"0 auto",marginTop:-3}}/>
              <div style={{fontSize:12,color:"#10b981",fontWeight:800,marginTop:4,whiteSpace:"nowrap"}}>x = {solVal.toFixed(2)}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Normal algebra / quadratic number line
  const rangeMin=Math.floor(Math.min(-3,solVal-1));
  const rangeMax=Math.ceil(Math.max(3,solVal+1));
  const ticks=Array.from({length:rangeMax-rangeMin+1},(_,i)=>rangeMin+i);
  const[r1,r2]=category==="quadratic"?extractBothRoots(answer):[null,null];
  const isRoot=(n:number)=>{
    if(r1!==null&&Math.abs(n-r1)<0.08)return true;
    if(r2!==null&&Math.abs(n-r2)<0.08)return true;
    return Math.abs(n-solVal)<0.08;
  };
  return (
    <div style={{marginTop:24}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.12em",textTransform:"uppercase",color:"#10b981",marginBottom:12}}>Number Line</div>
      <div style={{background:"white",borderRadius:16,border:"2px solid rgba(16,185,129,0.2)",padding:"20px 24px"}}>
        <div style={{position:"relative",height:52}}>
          <div style={{position:"absolute",top:"38%",left:"2%",right:"2%",height:3,background:"linear-gradient(90deg,#10b981,#0ea5e9)",borderRadius:3}}/>
          {ticks.map(n=>{
            const pct=((n-rangeMin)/(rangeMax-rangeMin))*96+2,hi=isRoot(n);
            return (
              <div key={n} style={{position:"absolute",left:`${pct}%`,transform:"translateX(-50%)",textAlign:"center"}}>
                <div style={{width:hi?12:8,height:hi?12:8,borderRadius:"50%",background:hi?"#10b981":"#cbd5e1",border:hi?"2px solid #065f46":"none",margin:"0 auto",marginTop:hi?-5:-3}}/>
                <div style={{fontSize:11,color:hi?"#10b981":"#94a3b8",fontWeight:hi?800:500,marginTop:6}}>{n}</div>
              </div>
            );
          })}
          {!Number.isInteger(solVal)&&(
            <div style={{position:"absolute",left:`${((solVal-rangeMin)/(rangeMax-rangeMin))*96+2}%`,transform:"translateX(-50%)",textAlign:"center"}}>
              <div style={{width:14,height:14,borderRadius:"50%",background:"#10b981",border:"3px solid #065f46",margin:"0 auto",marginTop:-5}}/>
              <div style={{fontSize:11,color:"#10b981",fontWeight:800,marginTop:5,whiteSpace:"nowrap"}}>x ≈ {solVal.toFixed(3)}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── MAIN PAGE ─────────────────────────────────────────────────────────────────
export default function SolvePage() {
  const[question,setQuestion]=useState("");
  const[answer,setAnswer]=useState("");
  const[loading,setLoading]=useState(false);
  const[error,setError]=useState("");
  const[image,setImage]=useState<string|null>(null);
  const[mode,setMode]=useState<"text"|"image">("text");
  const[cameraOpen,setCameraOpen]=useState(false);
  const[copied,setCopied]=useState(false);
  const[showModal,setShowModal]=useState(false);
  const[selectedMethod,setSelectedMethod]=useState<SolveMethod|null>(null);
  const[problemCategory,setProblemCategory]=useState("arithmetic");
  const fileInputRef=useRef<HTMLInputElement>(null);
  const videoRef=useRef<HTMLVideoElement>(null);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const streamRef=useRef<MediaStream|null>(null);
  const searchParams=useSearchParams();

  useEffect(()=>{
    const q=searchParams.get("q");
    if(q){setQuestion(decodeURIComponent(q));setMode("text");}
  },[searchParams]);

  function convertToBase64(file:File):Promise<string>{
    return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result as string);r.onerror=rej;r.readAsDataURL(file);});
  }

  async function handleImageUpload(e:React.ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];if(!file)return;
    setImage(await convertToBase64(file));setMode("image");setAnswer("");setError("");
  }

  async function openCamera(){
    try{
      setCameraOpen(true);
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
      streamRef.current=stream;
      if(videoRef.current){videoRef.current.srcObject=stream;videoRef.current.play();}
    }catch{setError("Camera not accessible.");setCameraOpen(false);}
  }

  function takePhoto(){
    if(!videoRef.current||!canvasRef.current)return;
    const canvas=canvasRef.current,video=videoRef.current;
    canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    canvas.getContext("2d")?.drawImage(video,0,0);
    setImage(canvas.toDataURL("image/jpeg"));closeCamera();setAnswer("");
  }

  function closeCamera(){streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;setCameraOpen(false);}

  function handleSolveClick(){
    if(mode==="text"&&!question.trim()){setError("Please enter a math problem.");return;}
    if(mode==="image"&&!image){setError("Please upload an image.");return;}
    setError("");setSelectedMethod(null);setShowModal(true);
  }

  async function handleSolveWithMethod(method:SolveMethod){
    setShowModal(false);setSelectedMethod(method);setLoading(true);setAnswer("");
    try{
      const res=await fetch("/api/solve",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({question:mode==="text"?question:null,image:mode==="image"?image:null,method})});
      const data=await res.json();
      setAnswer(data.answer);
      const cat=data.category||detectProblemCategory(question);
      setProblemCategory(cat);
      const lbl=mode==="text"?question:"📷 Photo problem";
      saveToHistory({problem:lbl,answer:data.answer,type:mode,imageThumb:mode==="image"&&image?image:undefined,problemType:detectProblemType(lbl,data.answer)});
    }catch{setError("Something went wrong. Please try again.");}
    setLoading(false);
  }

  function handleClear(){setQuestion("");setAnswer("");setError("");setImage(null);setMode("text");setSelectedMethod(null);closeCamera();setProblemCategory("arithmetic");}

  function handleCopy(){
    if(!answer)return;
    navigator.clipboard.writeText(`Problem: ${question||"(photo)"}\n\nSolution:\n${answer}`);
    setCopied(true);setTimeout(()=>setCopied(false),2000);
  }

  const activeMethod=METHODS.find(m=>m.id===selectedMethod);
  const catEmoji=({"geometry":"🔵","quadratic":"📉","algebra":"🔤","trigonometry":"📐","calculus":"∫","logarithm":"📊","percentage":"%","statistics":"📈","arithmetic":"🔢"} as Record<string,string>)[detectProblemCategory(question)]??"🔢";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        body{background:#e0f2fe}
        .sp-root{min-height:100vh;background:linear-gradient(145deg,#dff3ff 0%,#c8eaff 40%,#d6f0ff 70%,#e8f9ff 100%);font-family:'Plus Jakarta Sans',sans-serif;position:relative;overflow-x:hidden;display:flex;flex-direction:column}
        .blob{position:fixed;border-radius:50%;filter:blur(80px);pointer-events:none;z-index:0}
        .blob-1{width:420px;height:420px;background:radial-gradient(circle,#7dd3fc,#38bdf8);top:-120px;right:-100px;opacity:0.3;animation:drift1 10s ease-in-out infinite}
        .blob-2{width:300px;height:300px;background:radial-gradient(circle,#bae6fd,#7dd3fc);bottom:-80px;left:-60px;opacity:0.35;animation:drift2 13s ease-in-out infinite}
        @keyframes drift1{0%,100%{transform:translate(0,0)}50%{transform:translate(-20px,30px)}}
        @keyframes drift2{0%,100%{transform:translate(0,0)}50%{transform:translate(25px,-30px)}}
        .anim{animation:riseUp 0.7s cubic-bezier(0.22,1,0.36,1) both}
        @keyframes riseUp{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
        .sp-topbar{background:rgba(255,255,255,0.85);backdrop-filter:blur(20px);border-bottom:2px solid rgba(56,189,248,0.15);padding:0 36px;height:70px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:200;box-shadow:0 4px 30px rgba(14,165,233,0.1);animation:slideDown 0.6s cubic-bezier(0.22,1,0.36,1) both}
        @keyframes slideDown{from{opacity:0;transform:translateY(-24px)}to{opacity:1;transform:translateY(0)}}
        .sp-topbar-left{display:flex;align-items:center;gap:10px}
        .sp-back,.sp-history-link{display:inline-flex;align-items:center;gap:6px;color:#0369a1;text-decoration:none;font-size:13px;font-weight:700;padding:10px 20px;background:white;border-radius:14px;transition:all 0.2s cubic-bezier(0.34,1.56,0.64,1);box-shadow:0 3px 0 rgba(14,165,233,0.2),0 6px 18px rgba(14,165,233,0.1)}
        .sp-back:hover,.sp-history-link:hover{background:#f0faff;color:#0284c7;transform:translateY(-3px) scale(1.04)}
        .sp-logo{font-family:'Syne',sans-serif;font-size:22px;font-weight:800;color:#0c4a6e;letter-spacing:-0.02em}
        .sp-logo span{background:linear-gradient(135deg,#0ea5e9,#38bdf8);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
        .sp-badge{font-size:11px;font-weight:700;color:#0369a1;background:rgba(56,189,248,0.12);border:1.5px solid rgba(56,189,248,0.25);padding:7px 16px;border-radius:100px;animation:pulseBadge 2.5s ease-in-out infinite}
        @keyframes pulseBadge{0%,100%{box-shadow:0 0 0 0 rgba(56,189,248,0.3)}50%{box-shadow:0 0 0 7px rgba(56,189,248,0)}}
        .sp-layout{display:flex;flex:1;position:relative;z-index:1}
        .sp-sidebar{width:280px;flex-shrink:0;padding:32px 22px;display:flex;flex-direction:column;gap:18px}
        .sp-scard{background:white;border-radius:24px;padding:26px 22px;box-shadow:0 3px 0 rgba(14,165,233,0.12),0 10px 32px rgba(14,165,233,0.09);transition:transform 0.3s cubic-bezier(0.34,1.56,0.64,1),box-shadow 0.3s ease}
        .sp-scard:hover{transform:translateY(-3px);box-shadow:0 3px 0 rgba(14,165,233,0.2),0 20px 44px rgba(14,165,233,0.14)}
        .sp-scard-title{font-family:'Syne',sans-serif;font-size:22px;font-weight:800;color:#0c4a6e;margin-bottom:8px;line-height:1.2}
        .sp-scard-title span{background:linear-gradient(135deg,#0ea5e9,#38bdf8);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
        .sp-section-label{font-size:10px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#7dd3fc;margin-bottom:12px}
        .sp-chips{display:flex;flex-direction:column;gap:8px}
        .sp-chip{padding:12px 16px;background:#f0faff;border:1.5px solid rgba(56,189,248,0.2);color:#0369a1;border-radius:14px;font-size:13px;font-family:'Plus Jakarta Sans',sans-serif;font-weight:700;cursor:pointer;transition:all 0.2s cubic-bezier(0.34,1.56,0.64,1);text-align:left;box-shadow:0 2px 0 rgba(14,165,233,0.14)}
        .sp-chip:hover{background:#e0f2fe;color:#0284c7;border-color:rgba(56,189,248,0.45);transform:translateX(6px) translateY(-1px)}
        .sp-tip{background:white;border-left:4px solid #38bdf8;border-radius:16px;padding:16px 18px;font-size:13px;color:#0369a1;font-weight:600;line-height:1.6;box-shadow:0 3px 0 rgba(14,165,233,0.1)}
        .sp-content{flex:1;padding:32px 36px 32px 12px;display:flex;flex-direction:column;gap:22px;overflow-y:auto}
        .sp-card{background:white;border-radius:28px;overflow:hidden;box-shadow:0 3px 0 rgba(14,165,233,0.12),0 14px 44px rgba(14,165,233,0.1)}
        .sp-tabs{display:flex;background:#e0f2fe;padding:8px;gap:8px}
        .sp-tab{flex:1;padding:14px 16px;background:transparent;border:none;border-radius:18px;color:#7dd3fc;font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:700;cursor:pointer;transition:all 0.25s cubic-bezier(0.34,1.56,0.64,1)}
        .sp-tab:hover{color:#0369a1;background:rgba(255,255,255,0.5)}
        .sp-tab.active{color:#0c4a6e;background:white;box-shadow:0 3px 0 rgba(14,165,233,0.16),0 8px 22px rgba(14,165,233,0.12);transform:scale(1.02)}
        .sp-body{padding:28px}
        .sp-label{display:block;font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#38bdf8;margin-bottom:12px}
        .sp-textarea{width:100%;padding:18px 20px;background:#f0faff;border:2px solid rgba(56,189,248,0.2);border-radius:18px;color:#0c4a6e;font-family:'Plus Jakarta Sans',sans-serif;font-size:15px;font-weight:600;line-height:1.7;resize:vertical;outline:none;transition:all 0.25s ease}
        .sp-textarea:focus{border-color:#38bdf8;background:white;box-shadow:0 0 0 5px rgba(56,189,248,0.12);transform:scale(1.008)}
        .sp-textarea::placeholder{color:#bae6fd;font-weight:500}
        .sp-hint{font-size:12px;color:#7dd3fc;margin-top:8px;font-weight:700}
        .sp-upload-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
        .sp-upload-btn{padding:30px 18px;background:#f0faff;border:2px solid rgba(56,189,248,0.2);border-radius:22px;color:#0369a1;font-family:'Plus Jakarta Sans',sans-serif;font-size:14px;font-weight:700;cursor:pointer;transition:all 0.2s cubic-bezier(0.34,1.56,0.64,1);text-align:center;line-height:2;box-shadow:0 4px 0 rgba(14,165,233,0.18)}
        .sp-upload-btn:hover{background:#e0f2fe;border-color:rgba(56,189,248,0.5);color:#0284c7;transform:translateY(-5px) scale(1.02)}
        .sp-upload-icon{display:block;font-size:32px;margin-bottom:10px}
        .sp-camera-view{position:relative;border-radius:18px;overflow:hidden;margin-bottom:16px;background:#0c4a6e}
        .sp-camera-guide{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:75%;height:55%;border:2px solid rgba(56,189,248,0.8);border-radius:12px;pointer-events:none;animation:pulseFrame 2s ease-in-out infinite}
        @keyframes pulseFrame{0%,100%{border-color:rgba(56,189,248,0.8)}50%{border-color:rgba(56,189,248,0.3)}}
        .sp-camera-hint{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:rgba(125,211,252,0.9);white-space:nowrap}
        .sp-camera-actions{display:flex;gap:12px}
        .sp-preview{border-radius:18px;overflow:hidden;margin-bottom:6px}
        .sp-preview img{width:100%;max-height:240px;object-fit:contain;display:block;background:#f0faff}
        .sp-preview-footer{padding:12px 18px;background:#e0f2fe;display:flex;align-items:center;gap:10px}
        .sp-preview-dot{width:9px;height:9px;background:#38bdf8;border-radius:50%;flex-shrink:0;animation:ping 1.8s ease-in-out infinite}
        @keyframes ping{0%{box-shadow:0 0 0 0 rgba(56,189,248,0.7)}70%{box-shadow:0 0 0 8px rgba(56,189,248,0)}100%{box-shadow:0 0 0 0 rgba(56,189,248,0)}}
        .sp-preview-text{font-size:13px;color:#0369a1;flex:1;font-weight:600}
        .sp-remove{background:none;border:none;color:#bae6fd;font-size:13px;cursor:pointer;font-weight:700;transition:all 0.2s;font-family:'Plus Jakarta Sans',sans-serif}
        .sp-remove:hover{color:#ef4444}
        .sp-error{margin-top:16px;padding:14px 18px;background:#fef2f2;border-radius:14px;color:#dc2626;font-size:13px;font-weight:700;animation:shake 0.45s ease both}
        @keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
        .sp-actions{margin-top:26px;display:flex;flex-direction:column;gap:12px}
        .sp-solve-btn{width:100%;padding:19px;background:linear-gradient(160deg,#38bdf8 0%,#0ea5e9 50%,#0284c7 100%);border:none;border-radius:20px;color:white;font-family:'Plus Jakarta Sans',sans-serif;font-size:16px;font-weight:800;cursor:pointer;position:relative;overflow:hidden;transition:transform 0.15s ease,box-shadow 0.15s ease;box-shadow:0 1px 0 #0369a1,0 4px 0 #075985,0 16px 36px rgba(14,165,233,0.38),inset 0 1px 0 rgba(255,255,255,0.28);letter-spacing:0.03em}
        .sp-solve-btn::after{content:'';position:absolute;top:0;left:-120%;width:55%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.4),transparent);transform:skewX(-20deg);animation:sweep 2.5s ease-in-out infinite}
        @keyframes sweep{0%{left:-120%}55%,100%{left:160%}}
        .sp-solve-btn:hover:not(:disabled){transform:translateY(-4px);box-shadow:0 1px 0 #0369a1,0 8px 0 #075985,0 26px 50px rgba(14,165,233,0.45),inset 0 1px 0 rgba(255,255,255,0.28)}
        .sp-solve-btn:active:not(:disabled){transform:translateY(5px)}
        .sp-solve-btn:disabled{background:#bae6fd;color:white;cursor:not-allowed;box-shadow:none}
        .sp-solve-btn:disabled::after{display:none}
        .sp-clear-btn{width:100%;padding:14px;background:white;border:2px solid rgba(56,189,248,0.2);border-radius:16px;color:#7dd3fc;font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:700;cursor:pointer;transition:all 0.2s cubic-bezier(0.34,1.56,0.64,1)}
        .sp-clear-btn:hover{color:#0369a1;background:#f0faff;border-color:rgba(56,189,248,0.4);transform:translateY(-2px)}
        .sp-capture-btn{flex:1;padding:14px;background:linear-gradient(160deg,#38bdf8,#0ea5e9);border:none;border-radius:16px;color:white;font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:800;cursor:pointer;transition:all 0.15s;box-shadow:0 4px 0 #075985}
        .sp-capture-btn:hover{transform:translateY(-3px)}
        .sp-cancel-btn{padding:14px 22px;background:white;border:2px solid rgba(56,189,248,0.2);border-radius:16px;color:#7dd3fc;font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:700;cursor:pointer;transition:all 0.2s}
        .sp-cancel-btn:hover{color:#ef4444;background:#fef2f2}
        .sp-answer{background:white;border-radius:28px;overflow:hidden;box-shadow:0 3px 0 rgba(14,165,233,0.14),0 16px 48px rgba(14,165,233,0.12);animation:popIn 0.55s cubic-bezier(0.34,1.56,0.64,1) both}
        @keyframes popIn{from{opacity:0;transform:scale(0.92)}to{opacity:1;transform:scale(1)}}
        .sp-answer-header{padding:22px 28px;display:flex;align-items:center;gap:14px}
        .sp-answer-icon{font-size:26px;animation:bounceIn 0.5s cubic-bezier(0.34,1.56,0.64,1) 0.2s both}
        @keyframes bounceIn{from{transform:scale(0) rotate(-25deg)}to{transform:scale(1) rotate(0deg)}}
        .sp-answer-title{font-family:'Syne',sans-serif;font-size:18px;color:white;font-weight:800;flex:1}
        .sp-copy-btn{padding:8px 16px;background:rgba(255,255,255,0.2);border:1.5px solid rgba(255,255,255,0.35);border-radius:12px;color:white;font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:700;cursor:pointer;transition:all 0.2s}
        .sp-copy-btn:hover{background:rgba(255,255,255,0.3);transform:scale(1.05)}
        .sp-answer-body{padding:30px;color:#0c4a6e;font-size:15px;font-weight:600;line-height:1.9;white-space:pre-wrap}
        .sp-answer-footer{padding:16px 28px;background:#f0faff;border-top:2px solid #e0f2fe;display:flex;align-items:center;justify-content:space-between}
        .sp-saved-tag{font-size:12px;color:#38bdf8;font-weight:700}
        .sp-view-history{font-size:12px;color:#0369a1;font-weight:800;text-decoration:none;padding:8px 16px;background:white;border-radius:10px;transition:all 0.2s;box-shadow:0 2px 0 rgba(14,165,233,0.15)}
        .sp-view-history:hover{background:#e0f2fe;transform:translateY(-2px)}
        .sp-footer{background:rgba(255,255,255,0.7);backdrop-filter:blur(14px);border-top:1px solid rgba(56,189,248,0.15);padding:16px 36px;text-align:center;position:relative;z-index:1}
        .sp-footer-text{font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#7dd3fc}
        .sp-dots{display:inline-flex;gap:5px;margin-left:10px}
        .sp-dot{width:6px;height:6px;background:rgba(255,255,255,0.8);border-radius:50%;animation:bounceDot 1.2s ease-in-out infinite}
        .sp-dot:nth-child(2){animation-delay:0.16s}.sp-dot:nth-child(3){animation-delay:0.32s}
        @keyframes bounceDot{0%,80%,100%{transform:scale(0.65) translateY(0);opacity:0.4}40%{transform:scale(1.1) translateY(-5px);opacity:1}}
        .modal-overlay{position:fixed;inset:0;background:rgba(12,74,110,0.5);backdrop-filter:blur(8px);z-index:500;display:flex;align-items:center;justify-content:center;padding:24px;animation:fadeIn 0.2s ease}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        .modal-box{background:white;border-radius:28px;padding:36px 32px;max-width:520px;width:100%;box-shadow:0 24px 80px rgba(0,0,0,0.22);animation:popIn 0.35s cubic-bezier(0.34,1.56,0.64,1) both}
        .modal-title{font-family:'Syne',sans-serif;font-size:24px;font-weight:800;color:#0c4a6e;margin-bottom:6px}
        .modal-subtitle{font-size:13px;color:#7dd3fc;font-weight:600;margin-bottom:28px}
        .modal-problem-preview{background:#f0faff;border:2px solid rgba(56,189,248,0.2);border-radius:14px;padding:12px 16px;margin-bottom:24px;font-size:14px;font-weight:700;color:#0369a1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .modal-methods{display:flex;flex-direction:column;gap:10px;margin-bottom:24px}
        .modal-method-btn{display:flex;align-items:center;gap:16px;padding:16px 20px;background:#f8fbff;border:2px solid rgba(56,189,248,0.15);border-radius:18px;cursor:pointer;transition:all 0.2s cubic-bezier(0.34,1.56,0.64,1);text-align:left;font-family:'Plus Jakarta Sans',sans-serif;width:100%}
        .modal-method-btn:hover{transform:translateX(6px) translateY(-2px);border-color:var(--mc);box-shadow:0 6px 20px var(--mg),4px 0 0 var(--mc);background:white}
        .modal-method-emoji{font-size:28px;flex-shrink:0}
        .modal-method-text{flex:1}
        .modal-method-title{font-size:15px;font-weight:800;color:#0c4a6e;margin-bottom:2px}
        .modal-method-desc{font-size:12px;color:#7dd3fc;font-weight:600}
        .modal-method-arrow{font-size:18px;color:#bae6fd;transition:all 0.2s}
        .modal-method-btn:hover .modal-method-arrow{color:var(--mc);transform:translateX(4px)}
        .modal-cancel{width:100%;padding:13px;background:#f0faff;border:2px solid rgba(56,189,248,0.15);border-radius:14px;color:#7dd3fc;font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:700;cursor:pointer;transition:all 0.2s}
        .modal-cancel:hover{background:#e0f2fe;color:#0369a1}
        .sp-cat-badge{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:700;padding:5px 12px;border-radius:100px;background:rgba(56,189,248,0.1);color:#0369a1;border:1.5px solid rgba(56,189,248,0.2);margin-bottom:8px}
      `}</style>

      <div className="sp-root">
        <div className="blob blob-1"/><div className="blob blob-2"/>
        <div className="sp-topbar">
          <div className="sp-topbar-left">
            <Link href="/" className="sp-back">← Back</Link>
            <Link href="/history" className="sp-history-link">📜 History</Link>
          </div>
          <div className="sp-logo">Photo<span>Math</span></div>
          <span className="sp-badge">AI Powered</span>
        </div>

        <div className="sp-layout">
          <div className="sp-sidebar">
            <div className="sp-scard anim" style={{animationDelay:"0.1s"}}>
              <span style={{fontSize:36,display:"block",marginBottom:12}}>📐</span>
              <div className="sp-scard-title">Math<br/><span>Solver</span></div>
              <p style={{fontSize:13,color:"#4a9cb8",fontWeight:500,lineHeight:1.65,marginTop:8}}>Type your problem or upload a photo — choose how to solve it!</p>
            </div>
            <div className="sp-scard anim" style={{animationDelay:"0.22s"}}>
              <div className="sp-section-label">Try an example</div>
              <div className="sp-chips">
                {["2x + 5 = 15","25% of 80","Circle area r=7","x² - 5x + 6 = 0","Triangle area base=6 height=4","sin(30°)","cos(45°)","log(1000)"].map(ex=>(
                  <button key={ex} className="sp-chip" onClick={()=>{setMode("text");setQuestion(ex);setImage(null);}}>{ex}</button>
                ))}
              </div>
            </div>
            <div className="sp-tip anim" style={{animationDelay:"0.6s"}}>
              💡 Problem type detected automatically as you type!
            </div>
          </div>

          <div className="sp-content">
            <div className="sp-card anim" style={{animationDelay:"0.18s"}}>
              <div className="sp-tabs">
                <button className={`sp-tab ${mode==="text"?"active":""}`} onClick={()=>{setMode("text");setImage(null);closeCamera();}}>✏️ Type Problem</button>
                <button className={`sp-tab ${mode==="image"?"active":""}`} onClick={()=>setMode("image")}>📸 Upload Image</button>
              </div>
              <div className="sp-body">
                {mode==="text"&&(
                  <div className="anim" style={{animationDelay:"0.28s"}}>
                    <span className="sp-label">Your Problem</span>
                    {question&&<div className="sp-cat-badge">{catEmoji}&nbsp;{detectProblemType(question,"").toUpperCase()} PROBLEM</div>}
                    <textarea className="sp-textarea" rows={5} value={question}
                      onChange={e=>setQuestion(e.target.value)}
                      onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();handleSolveClick();}}}
                      placeholder="e.g. Circle area r=7  or  2x + 5 = 15  or  sin(30°)"/>
                    <p className="sp-hint">Press Enter to solve · Shift+Enter for new line</p>
                  </div>
                )}
                {mode==="image"&&(
                  <div className="anim" style={{animationDelay:"0.22s"}}>
                    {!cameraOpen&&!image&&(
                      <div>
                        <span className="sp-label">Select Method</span>
                        <div className="sp-upload-grid">
                          <button className="sp-upload-btn" onClick={()=>fileInputRef.current?.click()}>
                            <span className="sp-upload-icon">📁</span>Upload from<br/>Computer
                          </button>
                          <button className="sp-upload-btn" onClick={openCamera}>
                            <span className="sp-upload-icon">📷</span>Open Live<br/>Camera
                          </button>
                        </div>
                        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} style={{display:"none"}}/>
                      </div>
                    )}
                    {cameraOpen&&(
                      <div>
                        <span className="sp-label">Align Within Frame</span>
                        <div className="sp-camera-view">
                          <video ref={videoRef} autoPlay playsInline style={{width:"100%",maxHeight:"300px",objectFit:"cover",display:"block"}}/>
                          <div className="sp-camera-guide"/>
                          <span className="sp-camera-hint">Position problem here</span>
                        </div>
                        <canvas ref={canvasRef} style={{display:"none"}}/>
                        <div className="sp-camera-actions">
                          <button className="sp-capture-btn" onClick={takePhoto}>📸 Capture</button>
                          <button className="sp-cancel-btn" onClick={closeCamera}>Cancel</button>
                        </div>
                      </div>
                    )}
                    {image&&!cameraOpen&&(
                      <div>
                        <span className="sp-label">Uploaded Image</span>
                        <div className="sp-preview">
                          <img src={image} alt="Math problem"/>
                          <div className="sp-preview-footer">
                            <div className="sp-preview-dot"/>
                            <span className="sp-preview-text">Image ready for analysis</span>
                            <button className="sp-remove" onClick={()=>{setImage(null);setAnswer("");}}>Remove</button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {error&&<div className="sp-error">⚠ {error}</div>}
                {!cameraOpen&&(
                  <div className="sp-actions">
                    <button className="sp-solve-btn" onClick={handleSolveClick} disabled={loading}>
                      {loading
                        ?<span style={{display:"inline-flex",alignItems:"center"}}>⚡ Solving...<span className="sp-dots"><span className="sp-dot"/><span className="sp-dot"/><span className="sp-dot"/></span></span>
                        :"✦ Choose How to Solve"}
                    </button>
                    {(question||image||answer)&&<button className="sp-clear-btn" onClick={handleClear}>🔄 Clear & Reset</button>}
                  </div>
                )}
              </div>
            </div>

            {answer&&activeMethod&&(
              <div className="sp-answer">
                <div className="sp-answer-header" style={{background:`linear-gradient(135deg,${activeMethod.color},${activeMethod.color}cc)`}}>
                  <span className="sp-answer-icon">{activeMethod.emoji}</span>
                  <h3 className="sp-answer-title">{activeMethod.title} Solution</h3>
                  <button className="sp-copy-btn" onClick={handleCopy}>{copied?"✓ Copied!":"📋 Copy"}</button>
                </div>
                <div className="sp-answer-body">{answer}</div>
                {selectedMethod==="graph"  &&<GraphView  equation={question} answer={answer} category={problemCategory}/>}
                {selectedMethod==="visual" &&<VisualView equation={question} answer={answer} category={problemCategory}/>}
                <div className="sp-answer-footer">
                  <span className="sp-saved-tag">✦ Saved to history</span>
                  <Link href="/history" className="sp-view-history">View History →</Link>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="sp-footer">
          <span className="sp-footer-text">PhotoMath · Powered by AI · School Edition</span>
        </div>
      </div>

      {showModal&&(
        <div className="modal-overlay" onClick={()=>setShowModal(false)}>
          <div className="modal-box" onClick={e=>e.stopPropagation()}>
            <div className="modal-title">How should I solve this? 🤔</div>
            <div className="modal-subtitle">Choose your preferred solving method</div>
            {question&&<div className="modal-problem-preview">📝 {question}</div>}
            {mode==="image"&&<div className="modal-problem-preview">📷 Photo problem uploaded</div>}
            <div className="modal-methods">
              {METHODS.map(m=>(
                <button key={m.id} className="modal-method-btn"
                  style={{"--mc":m.color,"--mg":m.glow} as React.CSSProperties}
                  onClick={()=>handleSolveWithMethod(m.id)}>
                  <span className="modal-method-emoji">{m.emoji}</span>
                  <div className="modal-method-text">
                    <div className="modal-method-title">{m.title}</div>
                    <div className="modal-method-desc">{m.desc}</div>
                  </div>
                  <span className="modal-method-arrow">→</span>
                </button>
              ))}
            </div>
            <button className="modal-cancel" onClick={()=>setShowModal(false)}>Cancel</button>
          </div>
        </div>
      )}
    </>
  );
}