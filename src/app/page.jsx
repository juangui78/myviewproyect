"use client";
import React, { useState, useEffect } from "react";
import {
  Navbar,
  NavbarBrand,
  NavbarMenu,
  NavbarContent,
  NavbarItem,
  NavbarMenuItem,
  NavbarMenuToggle,
  Button,
} from "@heroui/react";
import NextImage from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import axios from "axios";
import style from "./web/global_components/navbar/styles/navbar.module.css";
import Whatsapp from "./web/global_components/icons/Whatsapp";

import SectionOne from "./sectionOne.client";
import InteractiveBlobs from "./InteractiveBlobs.client";
import SuccessCasesSection from "./SuccessCasesSection.client";
import ContactSection from "./ContactSection.client";
import Footer from "./web/global_components/footer/Footer";
import BeforeAfterTimeline from "./BeforeAfterTimeline.client";
import MarketingShareMockup from "./MarketingShareMockup.client";
import FloatingWhatsapp from "./FloatingWhatsapp.client";
import HowItWorksSection from "./HowItWorksSection.client";
import HeroVideoShowcase from "./HeroVideoShowcase.client";

// Axios defaults.baseURL removido para soportar deploy de producción con rutas relativas

const words = ["parcelas", "terrenos", "obras"];

const RotatingWords = React.memo(function RotatingWords() {
  const [wordIndex, setWordIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setWordIndex((prevIndex) => (prevIndex + 1) % words.length);
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  return (
    <span className="relative inline-flex justify-center lg:justify-start items-center h-[1.2em] overflow-hidden">
      <span className="invisible pointer-events-none select-none">terrenos</span>
      <AnimatePresence mode="wait">
        <motion.span
          key={wordIndex}
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -20, opacity: 0 }}
          transition={{ duration: 0.35, ease: "easeInOut" }}
          className="absolute text-gradient text-glow-animated left-0 right-0 text-center lg:text-left pl-0 pr-2"
        >
          {words[wordIndex]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
});

export default function Home() {
  return (
    <div className="bg-[#02121B] bg-[url(/images/op11.webp)] bg-no-repeat bg-cover bg-grid-pattern overflow-hidden h-full min-h-screen text-foreground relative">
      <InteractiveBlobs />



      <div className="overflow-y-auto overflow-x-hidden h-[100vh] scrollbar scroll-smooth relative z-10">
        <Navbar
          disableAnimation
          isBordered
          className={style.NavBar}
          position="sticky"
        >
          <NavbarContent className="sm:hidden" justify="start">
            <NavbarMenuToggle className="text-white" />
          </NavbarContent>

          <NavbarContent className="sm:hidden pr-3" justify="center">
            <NavbarBrand>
              <Link href="/">
                <NextImage
                  src="/logos/completo-fullblanco.png"
                  className="object-contain cursor-pointer"
                  alt="logo"
                  width={140}
                  height={45}
                  priority
                />
              </Link>
            </NavbarBrand>
          </NavbarContent>

          <NavbarContent className="hidden sm:flex gap-6" justify="center">
            <NavbarBrand>
              <Link href="/">
                <NextImage
                  src="/logos/completo-fullblanco.png"
                  className="object-contain cursor-pointer"
                  alt="logo"
                  width={150}
                  height={48}
                  priority
                />
              </Link>
            </NavbarBrand>
            <NavbarItem>
              <Link className="text-white font-medium hover:text-primary transition-colors" href="/inmobiliarias">
                Inmobiliarias
              </Link>
            </NavbarItem>
            <NavbarItem>
              <Link className="text-white font-medium hover:text-primary transition-colors" href="/ingenieria-topografia">
                Ingeniería y Topografía
              </Link>
            </NavbarItem>
          </NavbarContent>

          <NavbarContent justify="end">
            <NavbarItem>
              <Button
                as={Link}
                color="primary"
                variant="light"
                href="/web/views/login"
                className="text-white"
              >
                Iniciar Sesion
              </Button>
            </NavbarItem>
          </NavbarContent>

          <NavbarMenu className="bg-[#02121B]/95 backdrop-blur-md border-t border-white/10">
            <NavbarMenuItem className="pt-4">
              <Link className="w-full text-white py-2 border-b border-white/5 hover:text-primary transition-colors" href="/inmobiliarias" size="lg">
                Inmobiliarias
              </Link>
            </NavbarMenuItem>
            <NavbarMenuItem>
              <Link className="w-full text-white py-2 hover:text-primary transition-colors" href="/ingenieria-topografia" size="lg">
                Ingeniería y Topografía
              </Link>
            </NavbarMenuItem>
          </NavbarMenu>
        </Navbar>

        {/* Hero Section - Dos bloques equilibrados + video a escala nítida con fade */}
        <section className="flex flex-col items-center justify-center min-h-[72vh] py-10 md:py-16 w-full mx-auto relative overflow-hidden">
          <div className="w-[90%] max-w-7xl flex flex-col lg:flex-row items-center justify-between gap-10 lg:gap-8 relative z-10 text-center lg:text-left">
            {/* Bloque izquierdo: Contenido editorial limpio */}
            <div className="w-full lg:w-[44%] flex flex-col items-center lg:items-start">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6 tracking-tight leading-[1.08] flex flex-wrap justify-center lg:justify-start items-center gap-x-3 gap-y-1.5">
                <span className="text-white">Transforma</span>
                <RotatingWords />
                <span className="inline-flex items-center gap-x-3">
                  <span className="text-white">en</span>
                  <span className="text-gradient text-glow-animated">modelos 3D</span>
                </span>
              </h1>

              <p className="text-base sm:text-lg md:text-xl text-gray-300/85 mb-8 max-w-lg leading-relaxed">
                Fotogrametría avanzada para construir, planificar y gestionar proyectos con eficiencia del futuro.
              </p>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4">
                <Button
                  as="a"
                  href="#contacto"
                  size="lg"
                  className="bg-gradient-to-r from-[#0CDBFF] to-[#00C662] text-[#02121B] font-bold px-8 h-12 text-base shadow-[0_0_26px_rgba(12,219,255,0.3)] hover:shadow-[0_0_38px_rgba(12,219,255,0.52)] hover:scale-[1.03] active:scale-[0.98] transition-all duration-300"
                >
                  Solicitar Información
                </Button>
                <Button
                  as="a"
                  href="#servicios"
                  size="lg"
                  className="bg-[#02121B]/55 backdrop-blur-md border border-white/20 text-white font-semibold px-6 h-12 text-base hover:border-[#0CDBFF]/60 hover:bg-[#0CDBFF]/10 transition-all duration-300"
                >
                  Ver servicios
                </Button>
              </div>
            </div>

            {/* Bloque derecho: Video a escala nítida (máx. 780px) con fade y tratamiento óptico */}
            <div className="w-full lg:w-[56%] flex justify-center lg:justify-end">
              <HeroVideoShowcase />
            </div>
          </div>
        </section>

        {/* Servicios - Niche Navigation Cards */}
        <div id="servicios" className="w-full py-10 md:py-14">
          <div className="w-[90%] md:w-[70%] mx-auto text-center mb-10">
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-5xl font-bold mb-4 text-gradient"
            >
              Nuestros Servicios
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-gray-400 max-w-2xl mx-auto"
            >
              Soluciones especializadas de fotogrametría y modelado 3D adaptadas a tu industria
            </motion.p>
          </div>
          <div className="w-[90%] md:w-[70%] mx-auto grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Inmobiliarias Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              whileHover={{ y: -8 }}
              className="glass-card glow-card-hover p-8 rounded-3xl border border-white/10 relative overflow-hidden group"
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 blur-[80px] rounded-full pointer-events-none group-hover:bg-primary/20 transition-all duration-700"></div>
              <div className="w-14 h-14 mb-6 rounded-2xl bg-[#0CDBFF]/10 border border-[#0CDBFF]/30 flex items-center justify-center text-[#0CDBFF] shadow-[0_0_20px_rgba(12,219,255,0.15)] group-hover:scale-110 transition-transform duration-300">
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <h2 className="text-3xl font-bold mb-3 bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">Inmobiliarias</h2>
              <p className="text-gray-400 mb-6 leading-relaxed">
                Vende lotes y proyectos más rápido con recorridos virtuales 3D interactivos. Atrae clientes internacionales y diferénciate con marketing inmersivo.
              </p>
              <ul className="space-y-2 mb-8 text-sm text-gray-400">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-primary rounded-full flex-shrink-0"></span>
                  Visitas virtuales 24/7
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-secondary rounded-full flex-shrink-0"></span>
                  Captación de clientes internacionales
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-primary rounded-full flex-shrink-0"></span>
                  Marketing inmobiliario 3D
                </li>
              </ul>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button as={Link} href="/inmobiliarias" className="bg-gradient-to-r from-primary to-secondary text-black font-bold shadow-[0_0_15px_rgba(12,219,255,0.3)]">
                  Ver planes y soluciones →
                </Button>
              </motion.div>
            </motion.div>

            {/* Ingeniería y Topografía Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.15 }}
              whileHover={{ y: -8 }}
              className="glass-card glow-card-hover p-8 rounded-3xl border border-white/10 relative overflow-hidden group"
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-secondary/10 blur-[80px] rounded-full pointer-events-none group-hover:bg-secondary/20 transition-all duration-700"></div>
              <div className="w-14 h-14 mb-6 rounded-2xl bg-[#10B981]/10 border border-[#10B981]/30 flex items-center justify-center text-[#10B981] shadow-[0_0_20px_rgba(16,185,129,0.15)] group-hover:scale-110 transition-transform duration-300">
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
              </div>
              <h2 className="text-3xl font-bold mb-3 bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">Ingeniería y Topografía</h2>
              <p className="text-gray-400 mb-6 leading-relaxed">
                Levantamientos aéreos de alta precisión con fotogrametría avanzada. Genera curvas de nivel, modelos DEM y exporta a CAD/GIS.
              </p>
              <ul className="space-y-2 mb-8 text-sm text-gray-400">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-primary rounded-full flex-shrink-0"></span>
                  Exportación CAD/GIS compatible
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-secondary rounded-full flex-shrink-0"></span>
                  Cálculos volumétricos precisos
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-primary rounded-full flex-shrink-0"></span>
                  Modelos de elevación (DEM)
                </li>
              </ul>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button as={Link} href="/ingenieria-topografia" className="bg-gradient-to-r from-primary to-secondary text-black font-bold shadow-[0_0_15px_rgba(12,219,255,0.3)]">
                  Ver planes y soluciones →
                </Button>
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Cómo Funciona - Proceso en 4 pasos adaptado por Nicho */}
        <HowItWorksSection />

        {/* Casos de Éxito - Alineado directamente con los 2 nichos (Inmobiliarias e Ingeniería) */}
        <SuccessCasesSection />

        {/* sección dos del landing con framer motion */}
        <SectionOne />
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="w-full py-10 md:py-14 mx-auto flex justify-center items-center"
        >
          <div className="w-[90%] md:w-[70%] grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
            <motion.div
              className="glass-card glow-card-hover p-8 rounded-2xl"
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <h2 className="font-bold text-3xl text-left text-white mb-6">
                Evolución en el Tiempo:{" "}
                <span className="text-[#0CDBFF] font-extrabold not-italic drop-shadow-[0_0_12px_rgba(12,219,255,0.4)]">
                  Modelos 3D Históricos
                </span>
              </h2>
              <p className="pt-2 text-base md:text-lg text-gray-200 leading-relaxed">
                Visualiza la transformación de terrenos, edificaciones y
                parcelaciones a lo largo del tiempo con nuestra línea del tiempo
                interactiva. Accede a modelos 3D detallados de cada fecha y
                analiza los cambios con precisión.
              </p>
              <ul className="pt-6 space-y-3 text-gray-300 text-sm md:text-base">
                <li className="flex items-center gap-3">
                  <span className="w-2 h-2 bg-[#0CDBFF] rounded-full flex-shrink-0"></span>
                  <span><strong className="text-white">Comparación temporal</strong> para evaluar progreso.</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-2 h-2 bg-emerald-400 rounded-full flex-shrink-0"></span>
                  <span><strong className="text-white">Acceso a versiones anteriores</strong> de cada modelo.</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-2 h-2 bg-[#0CDBFF] rounded-full flex-shrink-0"></span>
                  <span><strong className="text-white">Seguimiento detallado</strong> de obras y cambios.</span>
                </li>
              </ul>
            </motion.div>

            <motion.div
              className="w-full flex items-center justify-center"
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <BeforeAfterTimeline />
            </motion.div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.5 }}
          className="w-full py-10 md:py-14 mx-auto flex justify-center items-center"
        >
          <div className="w-[90%] md:w-[70%] glass-card glow-card-hover p-10 rounded-3xl relative overflow-hidden bg-gradient-to-br from-white/5 to-white/0">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[100px] rounded-full pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-secondary/10 blur-[100px] rounded-full pointer-events-none"></div>

            <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
              <div className="flex-1">
                <h2 className="font-bold text-4xl text-left text-white mb-4">
                  Aprovéchate del{" "}
                  <span className="text-[#0CDBFF] font-extrabold not-italic drop-shadow-[0_0_12px_rgba(12,219,255,0.4)]">
                    marketing 3D
                  </span>
                </h2>
                <p className="text-lg text-gray-200 leading-relaxed">
                  Comparte tus modelos 3D en redes sociales, páginas web y
                  aplicaciones móviles. <span className="text-white font-medium">Visualización interactiva</span> que cautiva a tus clientes desde el primer momento.
                </p>
              </div>
              <div className="flex-1 flex justify-center w-full">
                <MarketingShareMockup />
              </div>
            </div>
          </div>
        </motion.div>

        <ContactSection />
        <Footer />
        <FloatingWhatsapp />
      </div>
    </div>
  );
}
