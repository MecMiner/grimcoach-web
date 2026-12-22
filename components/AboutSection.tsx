'use client';

import React, { useState } from 'react';
import {
  Heart,
  Eye,
  CheckCircle2,
  Search,
  ScanFace,
  BookOpen,
} from 'lucide-react';
import { UNIVERSAL_EMOTIONS } from '../types';

export const AboutSection: React.FC = () => {
  const [selectedEmotionId, setSelectedEmotionId] = useState<string>('alegria');
  const currentEmotion =
    UNIVERSAL_EMOTIONS.find((e) => e.id === selectedEmotionId) || UNIVERSAL_EMOTIONS[0];

  return (
    <section id="sobre" className="py-20 lg:py-28 bg-white border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Bloco 1: O Projeto */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-[#4F46E5] text-xs font-bold uppercase tracking-wider">
              <Heart className="w-3.5 h-3.5" />
              <span>Sobre o GrimCoach</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
              Entender expressões aproxima pessoas.
            </h2>

            <p className="text-base text-slate-600 leading-relaxed">
              Para muitas crianças no espectro autista, perceber o que alguém está sentindo apenas
              pelo olhar ou pelo sorriso pode ser um grande desafio no dia a dia.
            </p>

            <p className="text-base text-slate-600 leading-relaxed">
              O <strong>GrimCoach</strong> transforma esse aprendizado em brincadeira: mostra sinais
              claros nos olhos, sobrancelhas e boca, e convida a criança a praticar as expressões em
              um ambiente seguro, divertido e sem cobranças.
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-6 rounded-3xl bg-[#F8FAFC] border border-slate-200/90 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 text-[#4F46E5] flex items-center justify-center">
                <Search className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-[#0F172A]">Sinais Fáceis de Ver</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Olhos, boca e sobrancelhas explicados de forma simples para reconhecer cada emoção.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-[#F8FAFC] border border-slate-200/90 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
                <ScanFace className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-[#0F172A]">Prática na Câmera</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                A criança imita a expressão olhando para a tela e recebe incentivos na hora.
              </p>
            </div>
          </div>
        </div>

        {/* Bloco 2: As Emoções Trabalhadas */}
        <div id="metodologia" className="pt-12 border-t border-slate-100 space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-[#4F46E5] text-xs font-bold uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Base Científica</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
              Conheça as 7 emoções trabalhadas nos jogos
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Cada atividade é inspirada no estudo científico das expressões faciais (sistema FACS),
              traduzido em pistas visuais simples para ajudar a criança a notar o que muda no rosto.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {UNIVERSAL_EMOTIONS.map((emotion) => {
              const isActive = selectedEmotionId === emotion.id;
              return (
                <button
                  key={emotion.id}
                  type="button"
                  onClick={() => setSelectedEmotionId(emotion.id)}
                  className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center justify-center ${
                    isActive
                      ? 'bg-[#4F46E5] text-white border-[#4F46E5] shadow-md shadow-indigo-500/20 scale-[1.02]'
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span className="text-sm font-bold capitalize">{emotion.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-6 sm:p-8 rounded-3xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-[#4F46E5]">
                  <Eye className="w-7 h-7" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-400 uppercase">Emoção</span>
                  <h3 className="text-2xl font-black text-[#0F172A] capitalize">
                    {currentEmotion.label}
                  </h3>
                </div>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                {currentEmotion.description}
              </p>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <span className="text-xs font-bold text-slate-700 block uppercase tracking-wider">
                O que observar no rosto:
              </span>
              <div className="flex flex-wrap gap-2">
                {currentEmotion.keyFeatures.map((feature, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                    {feature}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
