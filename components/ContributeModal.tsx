'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  X,
  UploadCloud,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  RefreshCw,
  FileText,
  Mail,
  Send,
  Camera,
  StopCircle,
  Video as VideoIcon,
  Clock,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  Users,
} from 'lucide-react';
import {
  ALL_EMOTIONS,
  CanonicalEmotion,
  ContributionStep,
  JobStatusResponse,
  ModalBaseProps,
  PARTICIPANT_AGE_GROUPS,
  ParticipantAgeGroup,
  VideoSubmissionResponse,
} from '@/types';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.mp4', '.webm', '.mov', '.avi', '.mkv'];
const RECORDING_DURATION_MS = 6000;
const BASELINE_PHASE_MS = 1500;

function pickSupportedRecorderMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', ext: '.webm' };
  }
  const candidates = [
    { mimeType: 'video/webm;codecs=vp9', ext: '.webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: '.webm' },
    { mimeType: 'video/webm', ext: '.webm' },
    { mimeType: 'video/mp4', ext: '.mp4' },
  ];
  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mimeType)) {
      return item;
    }
  }
  return { mimeType: '', ext: '.webm' };
}

export const ContributeModal: React.FC<ModalBaseProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState<ContributionStep>('select_emotion');
  const [selectedEmotion, setSelectedEmotion] = useState<CanonicalEmotion>('alegria');
  const [inputMode, setInputMode] = useState<'record' | 'upload'>('record');

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
  const [previewNeedsCssMirror, setPreviewNeedsCssMirror] = useState(false);

  const [userEmail, setUserEmail] = useState('');
  const [ageGroup, setAgeGroup] = useState<ParticipantAgeGroup>('unknown');
  const [consentGiven, setConsentGiven] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [submission, setSubmission] = useState<VideoSubmissionResponse | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatusResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mirrorCanvasStreamRef = useRef<MediaStream | null>(null);
  const mirrorFrameIdRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const previewUrlRef = useRef<string | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setVideoPreviewUrl(null);
  }, []);

  const setNewPreviewUrl = useCallback((blob: Blob) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const url = URL.createObjectURL(blob);
    previewUrlRef.current = url;
    setVideoPreviewUrl(url);
  }, []);

  const clearRecordingTimers = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (recordIntervalRef.current) {
      clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
    if (recordTimeoutRef.current) {
      clearTimeout(recordTimeoutRef.current);
      recordTimeoutRef.current = null;
    }
  }, []);

  const stopMirrorPipeline = useCallback(() => {
    if (mirrorFrameIdRef.current !== null) {
      cancelAnimationFrame(mirrorFrameIdRef.current);
      mirrorFrameIdRef.current = null;
    }
    if (mirrorCanvasStreamRef.current) {
      mirrorCanvasStreamRef.current.getTracks().forEach((track) => track.stop());
      mirrorCanvasStreamRef.current = null;
    }
  }, []);

  const stopCameraStream = useCallback(() => {
    clearRecordingTimers();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {
        // ignora se já inativo
      }
    }
    stopMirrorPipeline();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsCameraActive(false);
    setIsRecording(false);
    setCountdown(null);
    setRecordingElapsedMs(0);
  }, [clearRecordingTimers, stopMirrorPipeline]);

  const handleClose = useCallback(() => {
    stopCameraStream();
    revokePreviewUrl();
    setStep('select_emotion');
    setVideoFile(null);
    setPreviewNeedsCssMirror(false);
    setUserEmail('');
    setAgeGroup('unknown');
    setConsentGiven(false);
    setErrorMessage(null);
    setInputMode('record');
    setSubmission(null);
    setJobStatus(null);
    setCopiedKey(false);
    onClose();
  }, [onClose, revokePreviewUrl, stopCameraStream]);

  // Limpeza ao desmontar
  useEffect(() => {
    return () => {
      stopCameraStream();
      revokePreviewUrl();
    };
  }, [revokePreviewUrl, stopCameraStream]);

  // Fechar com Escape (quando não está gravando nem enviando)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRecording && !isSubmitting && countdown === null) {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [countdown, handleClose, isOpen, isRecording, isSubmitting]);

  // Polling em tempo real do job após envio bem-sucedido
  useEffect(() => {
    if (!isOpen || step !== 'success' || !submission?.session_id) return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 40; // ~2 minutos

    const pollStatus = async () => {
      attempts += 1;
      try {
        const res = await fetch(`/api/media/jobs/${encodeURIComponent(submission.session_id)}`, {
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as JobStatusResponse;
        if (cancelled) return;
        setJobStatus(data);

        if (
          data.status_processamento === 'concluido' ||
          data.status_processamento === 'rejeitado' ||
          data.status_processamento === 'erro'
        ) {
          clearInterval(intervalId);
        }
      } catch {
        // ignora falhas transitórias de rede durante polling
      }

      if (attempts >= maxAttempts) {
        clearInterval(intervalId);
      }
    };

    pollStatus();
    const intervalId = setInterval(pollStatus, 3000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [isOpen, step, submission?.session_id]);

  if (!isOpen) return null;

  const startCamera = async () => {
    setErrorMessage(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMessage('Seu navegador não oferece suporte à captura por câmera. Use a aba "Arquivo".');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      mediaStreamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
    } catch {
      setErrorMessage('Não foi possível acessar a câmera. Verifique as permissões do navegador.');
    }
  };

  const stopRecording = () => {
    clearRecordingTimers();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const beginMediaRecorder = () => {
    if (!mediaStreamRef.current) return;
    stopMirrorPipeline();
    recordedChunksRef.current = [];
    setErrorMessage(null);

    // Grava o vídeo já espelhado horizontalmente via canvas offscreen,
    // garantindo que o preview e as fotos geradas fiquem idênticos ao que o usuário viu na câmera.
    let streamToRecord: MediaStream = mediaStreamRef.current;
    let bakedMirrored = false;

    const videoEl = liveVideoRef.current;
    if (videoEl && typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      if (typeof canvas.captureStream === 'function') {
        const width = videoEl.videoWidth || 640;
        const height = videoEl.videoHeight || 480;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          const drawMirroredFrame = () => {
            if (!liveVideoRef.current || !mediaStreamRef.current) {
              mirrorFrameIdRef.current = null;
              return;
            }
            ctx.setTransform(-1, 0, 0, 1, canvas.width, 0);
            ctx.drawImage(liveVideoRef.current, 0, 0, canvas.width, canvas.height);
            mirrorFrameIdRef.current = requestAnimationFrame(drawMirroredFrame);
          };

          // Desenha o primeiro quadro imediatamente antes de iniciar o MediaRecorder
          ctx.setTransform(-1, 0, 0, 1, canvas.width, 0);
          ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
          mirrorFrameIdRef.current = requestAnimationFrame(drawMirroredFrame);

          const canvasStream = canvas.captureStream(30);
          mirrorCanvasStreamRef.current = canvasStream;
          streamToRecord = canvasStream;
          bakedMirrored = true;
        }
      }
    }

    const { mimeType, ext } = pickSupportedRecorderMime();
    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(streamToRecord, { mimeType })
        : new MediaRecorder(streamToRecord);
    } catch {
      // Fallback caso o navegador não suporte MediaRecorder sobre canvasStream
      stopMirrorPipeline();
      bakedMirrored = false;
      recorder = mimeType
        ? new MediaRecorder(mediaStreamRef.current, { mimeType })
        : new MediaRecorder(mediaStreamRef.current);
    }

    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        recordedChunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      stopMirrorPipeline();
      const finalType = mimeType || recorder.mimeType || 'video/webm';
      const blob = new Blob(recordedChunksRef.current, { type: finalType });
      if (blob.size > 0) {
        const file = new File([blob], `expressao_${selectedEmotion}_${Date.now()}${ext}`, {
          type: finalType,
        });
        setVideoFile(file);
        setPreviewNeedsCssMirror(!bakedMirrored);
        setNewPreviewUrl(blob);
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
      setIsCameraActive(false);
      setIsRecording(false);
      setRecordingElapsedMs(0);
    };

    const startedAt = Date.now();
    recorder.start(250);
    setIsRecording(true);
    setRecordingElapsedMs(0);

    recordIntervalRef.current = setInterval(() => {
      setRecordingElapsedMs(Math.min(RECORDING_DURATION_MS, Date.now() - startedAt));
    }, 100);

    recordTimeoutRef.current = setTimeout(() => {
      stopRecording();
    }, RECORDING_DURATION_MS);
  };

  const handleStartCountdownAndRecord = () => {
    if (!mediaStreamRef.current || isRecording || countdown !== null) return;
    clearRecordingTimers();
    let remaining = 3;
    setCountdown(remaining);

    countdownTimerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (countdownTimerRef.current) {
          clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setCountdown(null);
        beginMediaRecorder();
      } else {
        setCountdown(remaining);
      }
    }, 800);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const extIdx = file.name.lastIndexOf('.');
    const ext = extIdx >= 0 ? file.name.slice(extIdx).toLowerCase() : '';

    if (!file.type.startsWith('video/') && !ALLOWED_EXTENSIONS.includes(ext)) {
      setErrorMessage('Por favor, selecione um arquivo de vídeo válido (MP4, WebM, MOV, AVI ou MKV).');
      return;
    }

    if (ext && !ALLOWED_EXTENSIONS.includes(ext)) {
      setErrorMessage(`Extensão ${ext} não suportada. Use MP4, WebM, MOV, AVI ou MKV.`);
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setErrorMessage('O arquivo de vídeo deve ter no máximo 50 MB.');
      return;
    }

    setErrorMessage(null);
    setVideoFile(file);
    setPreviewNeedsCssMirror(false);
    setNewPreviewUrl(file);
  };

  const handleNextStep = () => {
    if (step === 'select_emotion') {
      setErrorMessage(null);
      setStep('upload_video');
    } else if (step === 'upload_video') {
      if (!videoFile) {
        setErrorMessage('Grave ou selecione um vídeo antes de prosseguir.');
        return;
      }
      stopCameraStream();
      setErrorMessage(null);
      setStep('consent');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanEmail = userEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.split('@')[1]?.includes('.')) {
      setErrorMessage('Por favor, informe um e-mail válido para receber a confirmação.');
      return;
    }

    if (!consentGiven || !videoFile) {
      setErrorMessage('É necessário aceitar os termos de consentimento para enviar.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append('video', videoFile);
      formData.append('selected_emotion', selectedEmotion);
      formData.append('consent_version', 'v1.0-2026');
      formData.append('consent_signed', 'true');
      formData.append('participant_age_group', ageGroup);
      formData.append('target_usage', 'game_phases');
      formData.append('email', cleanEmail);

      // Envia via BFF do Next.js (que anexa X-API-Key server-side)
      const response = await fetch('/api/media/submit', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || data?.detail || `Erro no servidor (HTTP ${response.status}).`);
      }

      setSubmission(data as VideoSubmissionResponse);
      setJobStatus(null);
      setStep('success');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Falha na comunicação com o servidor.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetryVideo = () => {
    revokePreviewUrl();
    setVideoFile(null);
    setPreviewNeedsCssMirror(false);
    setSubmission(null);
    setJobStatus(null);
    setErrorMessage(null);
    setStep('upload_video');
  };

  const handleCopyKey = async () => {
    if (!submission?.access_key) return;
    try {
      await navigator.clipboard.writeText(submission.access_key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // ignora se clipboard indisponível
    }
  };

  const selectedEmotionDetails = ALL_EMOTIONS.find((e) => e.id === selectedEmotion);
  const isBaselinePhase = isRecording && recordingElapsedMs < BASELINE_PHASE_MS && selectedEmotion !== 'neutro';
  const progressPct = Math.min(100, Math.round((recordingElapsedMs / RECORDING_DURATION_MS) * 100));
  const secondsElapsed = (recordingElapsedMs / 1000).toFixed(1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contribute-modal-title"
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#4F46E5]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 id="contribute-modal-title" className="text-base font-bold text-[#0F172A]">
                Ajude-nos a Melhorar o GrimCoach
              </h2>
              <p className="text-xs text-slate-500 font-medium">Compartilhe uma expressão em vídeo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar janela"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Indicador de Passos */}
        {step !== 'success' && (
          <div className="grid grid-cols-3 border-b border-slate-100 bg-white text-xs font-semibold text-center">
            <div
              className={`py-2.5 border-b-2 transition-all ${
                step === 'select_emotion'
                  ? 'border-[#4F46E5] text-[#4F46E5]'
                  : 'border-transparent text-slate-400'
              }`}
            >
              1. Emoção
            </div>
            <div
              className={`py-2.5 border-b-2 transition-all ${
                step === 'upload_video'
                  ? 'border-[#4F46E5] text-[#4F46E5]'
                  : 'border-transparent text-slate-400'
              }`}
            >
              2. Vídeo
            </div>
            <div
              className={`py-2.5 border-b-2 transition-all ${
                step === 'consent'
                  ? 'border-[#4F46E5] text-[#4F46E5]'
                  : 'border-transparent text-slate-400'
              }`}
            >
              3. Dados & Termo
            </div>
          </div>
        )}

        {/* Corpo do Modal */}
        <div className="p-6 overflow-y-auto flex-1">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* PASSO 1: Seleção da Emoção (8 emoções canônicas do contrato) */}
          {step === 'select_emotion' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">Qual expressão você deseja gravar?</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Escolha uma das expressões abaixo para ajudar a enriquecer os jogos das crianças.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {ALL_EMOTIONS.map((emotion) => {
                  const isSelected = selectedEmotion === emotion.id;
                  return (
                    <button
                      key={emotion.id}
                      type="button"
                      onClick={() => setSelectedEmotion(emotion.id)}
                      className={`p-3 rounded-2xl text-left border text-sm transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'border-[#4F46E5] bg-indigo-50/70 text-[#4F46E5] ring-2 ring-[#4F46E5]/20'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                      }`}
                    >
                      <span className="font-bold capitalize">{emotion.label}</span>
                      <span className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-snug">
                        {emotion.description}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedEmotionDetails && (
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-xs space-y-1.5">
                  <span className="font-bold text-[#0F172A] block">
                    Dicas para fazer {selectedEmotionDetails.label}:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedEmotionDetails.keyFeatures.map((tip, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-600 font-medium text-[11px]"
                      >
                        {tip}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PASSO 2: Câmera Guiada ou Upload */}
          {step === 'upload_video' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Expressão:{' '}
                    <span className="text-[#4F46E5] capitalize">{selectedEmotionDetails?.label}</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedEmotion === 'neutro'
                      ? 'Grave 6 segundos mantendo o rosto relaxado e bem iluminado.'
                      : 'Comece 1,5s com o rosto neutro e depois faça a expressão de forma nítida.'}
                  </p>
                </div>

                {!videoFile && (
                  <div className="flex p-1 bg-slate-100 rounded-xl text-xs font-bold shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        stopCameraStream();
                        setInputMode('record');
                      }}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                        inputMode === 'record'
                          ? 'bg-white text-[#4F46E5] shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Gravar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopCameraStream();
                        setInputMode('upload');
                      }}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                        inputMode === 'upload'
                          ? 'bg-white text-[#4F46E5] shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Arquivo</span>
                    </button>
                  </div>
                )}
              </div>

              {videoFile ? (
                <div className="space-y-3">
                  <div className="relative rounded-2xl overflow-hidden bg-black aspect-video max-h-60 mx-auto border border-slate-200 shadow-inner flex items-center justify-center">
                    {videoPreviewUrl && (
                      <video
                        src={videoPreviewUrl}
                        controls
                        playsInline
                        className={`w-full h-full object-contain ${
                          previewNeedsCssMirror ? 'scale-x-[-1]' : ''
                        }`}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-slate-600 font-medium truncate max-w-[260px]">
                      {videoFile.name} ({(videoFile.size / (1024 * 1024)).toFixed(1)} MB)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setVideoFile(null);
                        setPreviewNeedsCssMirror(false);
                        revokePreviewUrl();
                      }}
                      className="text-[#4F46E5] font-semibold hover:underline flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Gravar ou escolher outro
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {inputMode === 'record' && (
                    <div className="space-y-3">
                      <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video max-h-60 mx-auto border border-slate-800 flex items-center justify-center">
                        <video
                          ref={liveVideoRef}
                          autoPlay
                          playsInline
                          muted
                          className={`w-full h-full object-cover scale-x-[-1] ${
                            !isCameraActive ? 'hidden' : ''
                          }`}
                        />

                        {/* Guia oval de enquadramento facial */}
                        {isCameraActive && (
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div
                              className={`w-36 h-48 rounded-full border-2 border-dashed transition-colors ${
                                isRecording
                                  ? isBaselinePhase
                                    ? 'border-sky-400/90'
                                    : 'border-emerald-400/90'
                                  : 'border-white/50'
                              }`}
                            />
                          </div>
                        )}

                        {!isCameraActive && (
                          <div className="text-center p-6 space-y-3">
                            <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-300 flex items-center justify-center mx-auto">
                              <VideoIcon className="w-6 h-6" />
                            </div>
                            <p className="text-xs text-slate-300 font-medium max-w-xs">
                              Posicione o rosto centralizado em local bem iluminado. A câmera será usada
                              apenas para esta gravação.
                            </p>
                            <button
                              type="button"
                              onClick={startCamera}
                              className="px-4 py-2 rounded-xl bg-[#4F46E5] hover:bg-indigo-600 text-white text-xs font-bold transition-all shadow-md inline-flex items-center gap-2"
                            >
                              <Camera className="w-4 h-4" />
                              <span>Ativar Câmera</span>
                            </button>
                          </div>
                        )}

                        {countdown !== null && (
                          <div className="absolute inset-0 bg-slate-950/55 flex flex-col items-center justify-center text-white">
                            <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                              Comece com o rosto relaxado...
                            </span>
                            <span className="text-5xl font-black mt-1">{countdown}</span>
                          </div>
                        )}

                        {isRecording && (
                          <>
                            <div className="absolute top-3 left-3 bg-rose-600/90 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-2 text-white text-xs font-bold">
                              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                              <span>
                                Gravando ({secondsElapsed}s / {(RECORDING_DURATION_MS / 1000).toFixed(0)}s)
                              </span>
                            </div>

                            <div className="absolute bottom-3 left-3 right-3 space-y-1.5">
                              <div
                                className={`px-3 py-1.5 rounded-xl text-center text-xs font-bold backdrop-blur-md ${
                                  isBaselinePhase
                                    ? 'bg-sky-900/85 text-sky-100 border border-sky-400/40'
                                    : 'bg-emerald-900/85 text-emerald-100 border border-emerald-400/40'
                                }`}
                              >
                                {isBaselinePhase
                                  ? '1/2 • Mantenha o rosto relaxado...'
                                  : `2/2 • Agora faça a expressão de ${selectedEmotionDetails?.label.toUpperCase()}!`}
                              </div>
                              <div className="w-full h-1.5 bg-white/25 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-400 transition-all duration-100"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            </div>
                          </>
                        )}
                      </div>

                      {isCameraActive && (
                        <div className="flex items-center justify-center gap-3">
                          {!isRecording ? (
                            <button
                              type="button"
                              disabled={countdown !== null}
                              onClick={handleStartCountdownAndRecord}
                              className="px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-md shadow-[#F97316]/20 flex items-center gap-2 active:scale-95"
                            >
                              <span className="w-2.5 h-2.5 rounded-full bg-white" />
                              <span>Iniciar Gravação (6s)</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={stopRecording}
                              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-md flex items-center gap-2 active:scale-95"
                            >
                              <StopCircle className="w-4 h-4" />
                              <span>Parar e Salvar</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {inputMode === 'upload' && (
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".mp4,.webm,.mov,.avi,.mkv,video/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />

                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-slate-300 hover:border-[#4F46E5] bg-[#F8FAFC] hover:bg-indigo-50/40 rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all group"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-slate-200 flex items-center justify-center text-slate-500 group-hover:text-[#4F46E5] group-hover:scale-110 transition-all">
                          <UploadCloud className="w-6 h-6" />
                        </div>
                        <p className="text-sm font-bold text-slate-700 mt-3 group-hover:text-[#4F46E5]">
                          Clique para escolher o vídeo do dispositivo
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          MP4, WebM, MOV, AVI ou MKV (máx. 50 MB)
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* PASSO 3: E-mail, Faixa Etária e Termo Ético */}
          {step === 'consent' && (
            <form id="contribute-consent-form" onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#4F46E5]" />
                  <span>Contato e Autorização</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enviaremos um link no seu e-mail para você conferir e aprovar suas fotos antes de
                  entrarem no aplicativo.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="user-email" className="block text-xs font-bold text-slate-700">
                    Seu e-mail *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      id="user-email"
                      type="email"
                      required
                      placeholder="seuemail@exemplo.com"
                      value={userEmail}
                      onChange={(e) => setUserEmail(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 transition-all outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="age-group" className="block text-xs font-bold text-slate-700">
                    Faixa etária (opcional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Users className="w-4 h-4" />
                    </div>
                    <select
                      id="age-group"
                      value={ageGroup}
                      onChange={(e) => setAgeGroup(e.target.value as ParticipantAgeGroup)}
                      className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-xs sm:text-sm text-[#0F172A] bg-white transition-all outline-none"
                    >
                      {PARTICIPANT_AGE_GROUPS.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-600 space-y-2 leading-relaxed">
                <div className="font-bold text-[#0F172A] flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                  <span>Termo de Consentimento (v1.0-2026)</span>
                </div>
                <p>
                  O vídeo enviado será usado exclusivamente na pesquisa GrimCoach. Após o recorte,
                  você receberá uma chave por e-mail para revisar e aprovar ou descartar cada foto.
                </p>
                <p>
                  Consulte todos os detalhes em{' '}
                  <Link
                    href="/termos"
                    target="_blank"
                    className="font-bold text-[#4F46E5] hover:underline"
                  >
                    Termos de Licença e Privacidade
                  </Link>
                  .
                </p>
              </div>

              <label className="flex items-start gap-3 cursor-pointer pt-1 p-2 rounded-xl hover:bg-slate-50 transition-colors">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="mt-0.5 w-4 h-4 text-[#4F46E5] rounded border-slate-300 focus:ring-[#4F46E5]"
                />
                <span className="text-xs font-semibold text-[#0F172A] leading-snug">
                  Concordo com os termos e autorizo o processamento do vídeo para a pesquisa do GrimCoach.
                </span>
              </label>
            </form>
          )}

          {/* PASSO 4: Sucesso + Acompanhamento em tempo real do Job */}
          {step === 'success' && submission && (
            <div className="py-4 flex flex-col items-center justify-center text-center space-y-4">
              {jobStatus?.status_processamento === 'rejeitado' ||
              jobStatus?.status_processamento === 'erro' ? (
                <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <AlertTriangle className="w-8 h-8" />
                </div>
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#10B981]">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
              )}

              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#0F172A]">
                  {jobStatus?.status_processamento === 'concluido'
                    ? 'Suas fotos estão prontas!'
                    : jobStatus?.status_processamento === 'rejeitado'
                    ? 'Não conseguimos identificar bem a expressão'
                    : jobStatus?.status_processamento === 'erro'
                    ? 'Não foi possível processar o vídeo'
                    : 'Vídeo recebido com sucesso!'}
                </h3>
                <p className="text-xs text-slate-500 max-w-md">
                  Expressão enviada:{' '}
                  <span className="font-bold text-[#4F46E5] capitalize">
                    {selectedEmotionDetails?.label}
                  </span>
                </p>
              </div>

              {/* Card de Status ao Vivo */}
              <div className="w-full max-w-md p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/90 text-left space-y-3 shadow-xs">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-600">Andamento:</span>
                  {(!jobStatus ||
                    jobStatus.status_processamento === 'na_fila' ||
                    jobStatus.status_processamento === 'processando') && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-[#4F46E5] font-bold">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      {jobStatus?.status_processamento === 'processando'
                        ? 'Preparando suas fotos...'
                        : 'Aguardando na fila'}
                    </span>
                  )}
                  {jobStatus?.status_processamento === 'concluido' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-[#10B981] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      {jobStatus.total_faces_salvas} foto(s) pronta(s)
                    </span>
                  )}
                  {jobStatus?.status_processamento === 'rejeitado' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 font-bold">
                      Tente gravar novamente
                    </span>
                  )}
                  {jobStatus?.status_processamento === 'erro' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold">
                      Falha temporária
                    </span>
                  )}
                </div>

                {jobStatus?.status_processamento === 'rejeitado' ? (
                  <div className="space-y-2 text-xs text-amber-900 bg-amber-50 p-3 rounded-xl border border-amber-200">
                    <p className="font-semibold">
                      {jobStatus.motivo_rejeicao ||
                        'Não foi possível confirmar a expressão com nitidez suficiente.'}
                    </p>
                    <p className="text-[11px] text-amber-800">
                      Dica: mantenha o rosto bem iluminado, inicie 1,5s neutro e faça a expressão de frente
                      para a câmera.
                    </p>
                  </div>
                ) : jobStatus?.status_processamento === 'erro' ? (
                  <div className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                    {jobStatus.erro_detalhe || 'Ocorreu uma falha temporária ao processar o vídeo.'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-start gap-2.5 text-xs text-slate-600">
                      <Mail className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" />
                      <div>
                        <span>Notificação e chave enviadas para: </span>
                        <strong className="text-[#0F172A]">{submission.email}</strong>
                      </div>
                    </div>

                    {submission.access_key && (
                      <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs">
                        <div className="truncate">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">
                            Sua chave de acesso
                          </span>
                          <span className="font-mono font-bold text-[#0F172A]">
                            {submission.access_key}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyKey}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 shrink-0"
                        >
                          {copiedKey ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#10B981]" />
                              Copiada
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copiar
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {jobStatus?.status_processamento !== 'concluido' && (
                      <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-500">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Você pode aguardar aqui ou fechar e acessar depois pelo e-mail.</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {jobStatus?.status_processamento === 'concluido' && submission.access_key && (
                  <Link
                    href={`/colaborador?chave=${encodeURIComponent(submission.access_key)}`}
                    onClick={handleClose}
                    className="px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-md inline-flex items-center gap-2"
                  >
                    <span>Avaliar Minhas Fotos Agora</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}

                {(jobStatus?.status_processamento === 'rejeitado' ||
                  jobStatus?.status_processamento === 'erro') && (
                  <button
                    type="button"
                    onClick={handleRetryVideo}
                    className="px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold transition-all shadow-md inline-flex items-center gap-2"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Gravar Novamente</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/20 active:scale-95"
                >
                  Fechar Janela
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé de Ações */}
        {step !== 'success' && (
          <div className="px-6 py-4 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-between">
            {step === 'select_emotion' ? (
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/60 transition-colors"
              >
                Cancelar
              </button>
            ) : (
              <button
                type="button"
                disabled={isRecording || isSubmitting}
                onClick={() => {
                  stopCameraStream();
                  setErrorMessage(null);
                  if (step === 'upload_video') setStep('select_emotion');
                  if (step === 'consent') setStep('upload_video');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/60 disabled:opacity-50 transition-colors"
              >
                Voltar
              </button>
            )}

            {step !== 'consent' ? (
              <button
                type="button"
                disabled={isRecording || countdown !== null}
                onClick={handleNextStep}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 shadow-md shadow-indigo-500/20 active:scale-95 transition-all"
              >
                Avançar
              </button>
            ) : (
              <button
                type="submit"
                form="contribute-consent-form"
                disabled={isSubmitting || !consentGiven || !userEmail.trim()}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#F97316] hover:bg-orange-600 shadow-md shadow-[#F97316]/25 disabled:opacity-50 disabled:pointer-events-none active:scale-95 transition-all flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Enviando vídeo...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Enviar Vídeo</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
