import Link from "next/link";

export default function Home() {
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
          background: #e8f6ff;
          font-family: 'Plus Jakarta Sans', sans-serif;
        }

        .page {
          min-height: 100vh;
          background: linear-gradient(145deg, #dff3ff 0%, #c8eaff 40%, #d6f0ff 70%, #e8f9ff 100%);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 60px 24px;
          position: relative;
          overflow: hidden;
        }

        /* Animated mesh blobs */
        .blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          pointer-events: none;
        }
        .blob-1 {
          width: 500px; height: 500px;
          background: radial-gradient(circle at 40% 40%, #7dd3fc, #38bdf8, #0ea5e9);
          top: -160px; right: -120px;
          opacity: 0.35;
          animation: drift1 10s ease-in-out infinite;
        }
        .blob-2 {
          width: 380px; height: 380px;
          background: radial-gradient(circle, #bae6fd, #7dd3fc);
          bottom: -100px; left: -80px;
          opacity: 0.4;
          animation: drift2 13s ease-in-out infinite;
        }
        .blob-3 {
          width: 250px; height: 250px;
          background: radial-gradient(circle, #e0f2fe, #bae6fd);
          top: 35%; left: 8%;
          opacity: 0.5;
          animation: drift3 16s ease-in-out infinite;
        }
        .blob-4 {
          width: 180px; height: 180px;
          background: radial-gradient(circle, #38bdf8, #0ea5e9);
          top: 20%; right: 12%;
          opacity: 0.18;
          animation: drift4 9s ease-in-out infinite;
        }

        @keyframes drift1 {
          0%,100% { transform: translate(0,0) rotate(0deg); }
          33% { transform: translate(-30px,40px) rotate(8deg); }
          66% { transform: translate(20px,-25px) rotate(-5deg); }
        }
        @keyframes drift2 {
          0%,100% { transform: translate(0,0) rotate(0deg); }
          40% { transform: translate(35px,-40px) rotate(-10deg); }
          70% { transform: translate(-15px,25px) rotate(6deg); }
        }
        @keyframes drift3 {
          0%,100% { transform: translate(0,0); }
          50% { transform: translate(40px,-50px); }
        }
        @keyframes drift4 {
          0%,100% { transform: translate(0,0) scale(1); }
          50% { transform: translate(-20px,30px) scale(1.2); }
        }

        /* hero content */
        .hero {
          text-align: center;
          max-width: 560px;
          width: 100%;
          position: relative;
          z-index: 2;
        }

        /* Entrance animations */
        .enter-1 { animation: riseUp 0.8s cubic-bezier(0.22,1,0.36,1) 0.1s both; }
        .enter-2 { animation: riseUp 0.8s cubic-bezier(0.22,1,0.36,1) 0.22s both; }
        .enter-3 { animation: riseUp 0.8s cubic-bezier(0.22,1,0.36,1) 0.34s both; }
        .enter-4 { animation: riseUp 0.8s cubic-bezier(0.22,1,0.36,1) 0.46s both; }
        .enter-5 { animation: riseUp 0.8s cubic-bezier(0.22,1,0.36,1) 0.58s both; }
        .enter-6 { animation: riseUp 0.8s cubic-bezier(0.22,1,0.36,1) 0.7s both; }

        @keyframes riseUp {
          from { opacity: 0; transform: translateY(36px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)    scale(1); }
        }

        /* Pill badge */
        .badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: white;
          border-radius: 100px;
          padding: 9px 22px;
          margin-bottom: 28px;
          font-size: 12px;
          font-weight: 700;
          color: #0369a1;
          box-shadow: 0 4px 24px rgba(14,165,233,0.18), 0 0 0 1px rgba(125,211,252,0.3);
          letter-spacing: 0.05em;
        }

        .badge-dot {
          width: 8px; height: 8px;
          background: #38bdf8;
          border-radius: 50%;
          animation: ping 1.8s ease-in-out infinite;
        }
        @keyframes ping {
          0%   { box-shadow: 0 0 0 0   rgba(56,189,248,0.8); }
          70%  { box-shadow: 0 0 0 9px rgba(56,189,248,0); }
          100% { box-shadow: 0 0 0 0   rgba(56,189,248,0); }
        }

        /* App Icon */
        .app-icon-wrap {
          display: flex;
          justify-content: center;
          margin-bottom: 30px;
        }

        .app-icon {
          width: 100px; height: 100px;
          background: linear-gradient(145deg, #7dd3fc, #0ea5e9);
          border-radius: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 50px;
          box-shadow:
            0 4px 0 #0284c7,
            0 8px 0 rgba(0,0,0,0.08),
            0 18px 40px rgba(14,165,233,0.4);
          animation: iconFloat 4s ease-in-out infinite;
          transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
          cursor: default;
        }
        .app-icon:hover { transform: rotate(-8deg) scale(1.1); }

        @keyframes iconFloat {
          0%,100% { transform: translateY(0); }
          50%      { transform: translateY(-10px); }
        }
        .app-icon:hover { animation: none; }

        /* Title */
        .title {
          font-family: 'Syne', sans-serif;
          font-size: 68px;
          font-weight: 800;
          color: #0c4a6e;
          line-height: 0.95;
          letter-spacing: -0.03em;
          margin-bottom: 18px;
        }
        .title-blue {
          background: linear-gradient(135deg, #0ea5e9, #38bdf8, #7dd3fc);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        /* Description */
        .desc {
          font-size: 17px;
          color: #0369a1;
          font-weight: 500;
          line-height: 1.75;
          margin-bottom: 44px;
          opacity: 0.85;
        }

        /* CTA Button */
        .cta-btn {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          padding: 20px 56px;
          background: linear-gradient(160deg, #38bdf8 0%, #0ea5e9 50%, #0284c7 100%);
          border: none;
          border-radius: 22px;
          color: white;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 16px;
          font-weight: 800;
          text-decoration: none;
          cursor: pointer;
          position: relative;
          overflow: hidden;
          transition: transform 0.15s ease, box-shadow 0.15s ease;
          box-shadow:
            0 1px 0 #0369a1,
            0 4px 0 #075985,
            0 8px 0 rgba(0,0,0,0.12),
            0 18px 36px rgba(14,165,233,0.4),
            inset 0 1px 0 rgba(255,255,255,0.3);
        }

        /* Shimmer sweep */
        .cta-btn::after {
          content: '';
          position: absolute;
          top: 0; left: -120%;
          width: 55%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent);
          transform: skewX(-20deg);
          animation: sweep 2.8s ease-in-out infinite;
        }
        @keyframes sweep {
          0%       { left: -120%; }
          55%,100% { left: 160%;  }
        }

        .cta-btn:hover {
          transform: translateY(-4px);
          box-shadow:
            0 1px 0 #0369a1,
            0 8px 0 #075985,
            0 14px 0 rgba(0,0,0,0.1),
            0 26px 48px rgba(14,165,233,0.45),
            inset 0 1px 0 rgba(255,255,255,0.3);
        }
        .cta-btn:active {
          transform: translateY(4px);
          box-shadow:
            0 1px 0 #0369a1,
            0 1px 0 #075985,
            0 6px 14px rgba(14,165,233,0.25),
            inset 0 2px 4px rgba(0,0,0,0.1);
        }

        .arrow {
          display: inline-block;
          font-size: 18px;
          transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1);
        }
        .cta-btn:hover .arrow { transform: translateX(7px); }

        /* Feature cards */
        .features {
          margin-top: 64px;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 18px;
          max-width: 560px;
          width: 100%;
          position: relative;
          z-index: 2;
        }

        .fcard {
          background: white;
          border-radius: 24px;
          padding: 28px 20px;
          text-align: center;
          transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.3s ease;
          box-shadow: 0 3px 0 rgba(14,165,233,0.12), 0 8px 28px rgba(14,165,233,0.09);
          cursor: default;
        }
        .fcard:hover {
          transform: translateY(-8px) scale(1.03);
          box-shadow: 0 3px 0 rgba(14,165,233,0.2), 0 24px 48px rgba(14,165,233,0.18);
        }

        .fcard-icon {
          font-size: 32px;
          margin-bottom: 14px;
          display: block;
          transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
        }
        .fcard:hover .fcard-icon { transform: scale(1.25) rotate(-8deg); }

        .fcard-title {
          font-size: 13px;
          font-weight: 800;
          color: #0c4a6e;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          margin-bottom: 7px;
        }
        .fcard-desc {
          font-size: 12px;
          color: #7ab8d4;
          font-weight: 500;
          line-height: 1.5;
        }

        .footer {
          margin-top: 50px;
          font-size: 12px;
          color: #7dd3fc;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          position: relative;
          z-index: 2;
        }
      `}</style>

      <div className="page">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
        <div className="blob blob-4" />

        <div className="hero">
          <div className="enter-1">
            <div className="badge">
              <div className="badge-dot" />
              AI Powered · School Edition
            </div>
          </div>

          <div className="enter-2">
            <div className="app-icon-wrap">
              <div className="app-icon">📐</div>
            </div>
          </div>

          <div className="enter-3">
            <h1 className="title">
              Photo<span className="title-blue">Math</span><br />Solver
            </h1>
          </div>

          <div className="enter-4">
            <p className="desc">
              Solve any math problem in seconds.<br />
              Type it out or simply snap a photo!
            </p>
          </div>

          <div className="enter-5">
            <Link href="/solve" className="cta-btn">
              Start Solving
              <span className="arrow">→</span>
            </Link>
          </div>
        </div>

        <div className="features">
          {[
            { icon: "📸", title: "Scan",  desc: "Photo any problem",   d: "0.72s" },
            { icon: "🧮", title: "Solve", desc: "Step-by-step AI",     d: "0.84s" },
            { icon: "🎓", title: "Learn", desc: "Understand clearly",  d: "0.96s" },
          ].map(f => (
            <div key={f.title} className="fcard"
              style={{ animation: `riseUp 0.8s cubic-bezier(0.22,1,0.36,1) ${f.d} both` }}>
              <span className="fcard-icon">{f.icon}</span>
              <div className="fcard-title">{f.title}</div>
              <div className="fcard-desc">{f.desc}</div>
            </div>
          ))}
        </div>

        <div className="footer enter-6">PhotoMath · Powered by AI</div>
      </div>
    </>
  );
}