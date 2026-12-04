import React from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { 
  Cpu, Power, Activity, ArrowDown, 
  Wrench, Lock
} from 'lucide-react';

const SERVICES = [
  {
    id: "01",
    title: "SIMATIC Automation",
    subtitle: "S7-300, S7-400, S7-1200, S7-1500",
    desc: "Complete lifecycle support for Siemens automation platforms. From legacy migration to TIA Portal integration.",
    icon: Cpu,
  },
  {
    id: "02",
    title: "Industrial Drives & Motors",
    subtitle: "SINAMICS, Micromaster, SIMOTICS",
    desc: "Low voltage converters and motor solutions optimized for precision control and energy efficiency.",
    icon: Power,
  },
  {
    id: "03",
    title: "PROFIBUS / PROFINET",
    subtitle: "Diagnostics & Infrastructure",
    desc: "Advanced network troubleshooting using ComBricks and ProfiTrace. We eliminate communication blind spots.",
    icon: Activity,
  },
  {
    id: "04",
    title: "Component Level Repair",
    subtitle: "IPC, HMI, PLC Modules",
    desc: "Fast-turnaround diagnostic and repair services. Extending the life of obsolete and discontinued parts.",
    icon: Wrench,
  }
];

export function LandingPage() {
  const { scrollYProgress } = useScroll();
  const heroY = useTransform(scrollYProgress, [0, 0.2], [0, 100]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.15], [1, 0]);

  // App listens for hashchange, so no full reload is needed
  const navigateToAdmin = () => {
    window.location.hash = "#admin/dashboard";
  };

  return (
    <div className="min-h-screen bg-brand-foreground text-slate-200 font-sans selection:bg-brand selection:text-brand-foreground overflow-x-hidden relative">
      
      {/* ── Navigation ── */}
      <nav className="fixed top-0 w-full z-50 bg-brand-foreground/95 backdrop-blur border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="" className="w-9 h-9 rounded-lg border border-white/10" />
            <span className="font-bold text-lg tracking-widest text-white uppercase">Gissmatic</span>
          </div>
          
          <div className="hidden md:flex items-center gap-8 text-sm text-slate-300">
            <a href="#portfolio" className="hover:text-white transition-colors">Capabilities</a>
            <a href="#contact" className="hover:text-white transition-colors">Contact</a>
          </div>

          <button 
            onClick={navigateToAdmin}
            className="flex h-10 items-center gap-2 rounded-lg border border-white/20 px-4 text-sm font-medium text-white hover:border-brand hover:text-brand transition-colors"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Staff login</span>
          </button>
        </div>
      </nav>

      {/* ── Hero Section ── */}
      <motion.section 
        style={{ y: heroY, opacity: heroOpacity }}
        className="relative min-h-[90vh] flex flex-col justify-center px-6 pt-20 z-10"
      >
        <div className="max-w-7xl mx-auto w-full">
          <div className="flex items-center gap-4 mb-8">
            <div className="h-[1px] w-12 bg-brand"></div>
            <span className="text-sm font-medium text-brand">Siemens Solution Partner</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white leading-[0.95] mb-8">
            Engineering<br />
            <span className="text-slate-400">Continuity.</span>
          </h1>
          
          <div className="grid md:grid-cols-2 gap-12 mt-16">
            <p className="text-lg md:text-xl text-slate-400 font-light leading-relaxed max-w-xl border-l border-white/10 pl-6">
              Specialized in legacy SIMATIC systems, drives, and advanced PROFIBUS/PROFINET diagnostics. We eliminate industrial downtime with surgical precision.
            </p>
            
            <div className="flex flex-col justify-end items-start md:items-end gap-4">
              <a href="#portfolio" className="group flex items-center justify-between w-full md:w-64 px-6 py-4 bg-white text-primary font-semibold hover:bg-brand hover:text-brand-foreground transition-colors duration-300 rounded-lg">
                <span>View capabilities</span>
                <ArrowDown className="w-5 h-5" aria-hidden="true" />
              </a>
              <div className="text-sm text-slate-400 text-left md:text-right mt-2">
                System Integration &bull; Procurement &bull; Repair
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* ── Expertise Statistics (Ticker style) ── */}
      <section className="border-y border-white/10 bg-primary z-20 relative">
        <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 divide-x divide-white/5">
          <div className="pl-0 md:pl-6">
            <div className="text-4xl font-light text-white mb-2">20<span className="text-brand">+</span></div>
            <div className="text-sm text-slate-400">Years Experience</div>
          </div>
          <div className="pl-6 md:pl-8">
            <div className="text-4xl font-light text-white mb-2">HMS</div>
            <div className="text-sm text-slate-400">Authorized Partner</div>
          </div>
          <div className="pl-6 md:pl-8">
            <div className="text-4xl font-light text-white mb-2">12<span className="text-brand">mo</span></div>
            <div className="text-sm text-slate-400">Warranty Coverage</div>
          </div>
          <div className="pl-6 md:pl-8">
            <div className="text-4xl font-light text-white mb-2">24/7</div>
            <div className="text-sm text-slate-400">Express Delivery</div>
          </div>
        </div>
      </section>

      {/* ── Services / Portfolio ── */}
      <section id="portfolio" className="py-24 md:py-32 px-6 z-10 relative bg-brand-foreground">
        <div className="max-w-7xl mx-auto">
          <div className="mb-20 flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div>
              <h2 className="text-4xl md:text-6xl font-bold text-white tracking-tight">Capabilities</h2>
              <div className="h-[2px] w-24 bg-brand mt-6"></div>
            </div>
            <p className="text-slate-400 max-w-md text-sm leading-relaxed">
              From supplying obsolete spare parts to full system migrations. We provide comprehensive lifecycle management for critical infrastructure.
            </p>
          </div>

          <div className="space-y-6">
            {SERVICES.map((srv, idx) => (
              <motion.div 
                key={srv.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="group relative block rounded-2xl bg-primary border border-white/10 hover:border-brand/50 transition-colors duration-300"
              >
                <div className="flex flex-col md:flex-row md:items-center p-8 md:p-10 gap-8 md:gap-16">
                  <div className="font-mono text-brand text-xl">{srv.id}</div>
                  
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold text-white mb-2">{srv.title}</h3>
                    <div className="font-mono text-sm text-brand mb-4">{srv.subtitle}</div>
                    <p className="text-slate-400 text-sm max-w-2xl leading-relaxed">{srv.desc}</p>
                  </div>
                  
                  <div className="hidden md:flex w-16 h-16 border border-white/10 group-hover:border-brand/50 rounded-xl items-center justify-center transition-colors">
                    <srv.icon className="w-6 h-6 text-slate-300 group-hover:text-brand transition-colors" aria-hidden="true" />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer id="contact" className="bg-primary pt-24 pb-12 px-6 border-t border-white/10 z-10 relative">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 lg:grid-cols-4 gap-16 mb-24">
          <div className="lg:col-span-2">
            <h2 className="text-3xl font-bold text-white tracking-tight mb-8">GISSMATIC</h2>
            <p className="text-slate-400 max-w-sm leading-relaxed mb-8">
              Your trusted partner for SIMATIC automation, component repair, and industrial network diagnostics.
            </p>
            <a href="mailto:sales@gissmatic.com" className="inline-flex items-center gap-2 text-xl font-light text-white hover:text-brand transition-colors">
              sales@gissmatic.com
            </a>
          </div>
          
          <div>
            <h4 className="text-sm font-semibold text-white mb-6">Headquarters</h4>
            <ul className="space-y-4 text-sm text-slate-400">
              <li>26 Sin Ming Lane #03-116</li>
              <li>Midview City</li>
              <li>Singapore 573971</li>
              <li className="pt-4 text-white">+65 6732 0848</li>
              <li className="text-white">+65 9009 1276</li>
            </ul>
          </div>
          
          <div>
            <h4 className="text-sm font-semibold text-white mb-6">Staff</h4>
            <ul className="space-y-4 text-sm text-slate-400">
              <li><button onClick={navigateToAdmin} className="hover:text-white transition-colors flex items-center gap-2"><Lock className="w-3 h-3" aria-hidden="true"/> Staff login</button></li>
            </ul>
          </div>
        </div>
        
        <div className="max-w-7xl mx-auto pt-8 border-t border-white/10 text-sm text-slate-300">
          <p>© {new Date().getFullYear()} Gissmatic Automatisierung Pte Ltd</p>
        </div>
      </footer>
    </div>
  );
}
