export type UniversalEmotion =
  | 'alegria'
  | 'tristeza'
  | 'raiva'
  | 'medo'
  | 'surpresa'
  | 'nojo'
  | 'desprezo';

export type CanonicalEmotion = UniversalEmotion | 'neutro';

export interface EmotionDefinition {
  id: CanonicalEmotion;
  label: string;
  description: string;
  keyFeatures: string[];
  actionUnits: string[];
  iconName?: string;
}

export const UNIVERSAL_EMOTIONS: EmotionDefinition[] = [
  {
    id: 'alegria',
    label: 'Alegria',
    description: 'Sorriso genuíno (Duchenne) com elevação das maçãs do rosto e contração orbicular.',
    actionUnits: ['AU6 (Elevação da bochecha)', 'AU12 (Puxador do canto dos lábios)'],
    keyFeatures: ['Elevação dos cantos dos lábios', 'Rugas sutis ao redor dos olhos'],
  },
  {
    id: 'tristeza',
    label: 'Tristeza',
    description: 'Aproximação das sobrancelhas internas e abaixamento dos cantos bucais.',
    actionUnits: [
      'AU1 (Elevação interna da sobrancelha)',
      'AU4 (Abaixador da sobrancelha)',
      'AU15 (Depressor do canto da boca)',
    ],
    keyFeatures: ['Cantos da boca voltados para baixo', 'Tensão no queixo e centro da testa'],
  },
  {
    id: 'raiva',
    label: 'Raiva',
    description: 'Sobrancelhas baixas e unidas, tensão nas pálpebras e compressão labial.',
    actionUnits: [
      'AU4 (Abaixador da sobrancelha)',
      'AU7 (Tensionador das pálpebras)',
      'AU23/24 (Compressor dos lábios)',
    ],
    keyFeatures: ['Sobrancelhas aproximadas e tensas', 'Lábios estreitados ou cerrados'],
  },
  {
    id: 'medo',
    label: 'Medo',
    description: 'Olhos arregalados, sobrancelhas retificadas/elevadas e boca aberta lateralmente.',
    actionUnits: [
      'AU1 (Elevação interna da sobrancelha)',
      'AU2 (Elevação externa)',
      'AU5 (Elevação da pálpebra superior)',
      'AU20 (Estirador dos lábios)',
    ],
    keyFeatures: ['Abertura ocular ampla', 'Boca esticada horizontalmente'],
  },
  {
    id: 'nojo',
    label: 'Nojo',
    description: 'Franzimento evidente do dorso nasal e tração do lábio superior.',
    actionUnits: ['AU9 (Levantador da asa do nariz)', 'AU10 (Levantador do lábio superior)'],
    keyFeatures: ['Rugas verticais no nariz', 'Elevação do lábio superior'],
  },
  {
    id: 'surpresa',
    label: 'Surpresa',
    description: 'Arqueamento suave das sobrancelhas, olhos bem abertos e mandíbula relaxada.',
    actionUnits: [
      'AU1 (Elevação interna)',
      'AU2 (Elevação externa)',
      'AU5 (Elevação palpebral)',
      'AU26 (Abertura mandibular)',
    ],
    keyFeatures: ['Sobrancelhas em arco', 'Abertura limpa da boca sem tensão labial'],
  },
  {
    id: 'desprezo',
    label: 'Desprezo',
    description: 'Assimetria labial característica com leve contração em apenas um dos cantos.',
    actionUnits: ['AU14 Unilateral (Covinha / Tensão unilateral da comissura)'],
    keyFeatures: ['Sorriso unilateral assimétrico', 'Tensão concentrada em um só lado'],
  },
];

export const NEUTRAL_EMOTION: EmotionDefinition = {
  id: 'neutro',
  label: 'Neutro',
  description: 'Face relaxada em estado basal, sem contração ativa de Action Units expressivas.',
  actionUnits: ['AU0 (Face basal / Repouso muscular)'],
  keyFeatures: ['Sobrancelhas e pálpebras relaxadas', 'Lábios em repouso sem tensão'],
};

/** 8 emoções canônicas aceitas pelo contrato v1.2.0 e pela grimcoach-media-api. */
export const ALL_EMOTIONS: EmotionDefinition[] = [...UNIVERSAL_EMOTIONS, NEUTRAL_EMOTION];

/**
 * Mapeamento clínico oficial (Contrato Seção 4.2):
 * nivel1 = mais fácil para a criança (ápice / high) até nivel4 = mais difícil (mínima / minimal).
 */
export type DifficultyLevel = 'nivel1' | 'nivel2' | 'nivel3' | 'nivel4';
export type ContractIntensity = 'high' | 'medium' | 'low' | 'minimal';
export type PyFeatIntensityLabel = 'apice' | 'moderada' | 'sutil' | 'minima';

export interface DifficultyLevelDefinition {
  level: DifficultyLevel;
  order: 1 | 2 | 3 | 4;
  shortLabel: string;
  intensity: ContractIntensity;
  intensityLabel: PyFeatIntensityLabel;
  intensityPt: string;
  clinicalDifficulty: string;
  scoreRange: string;
  description: string;
}

export const DIFFICULTY_LEVELS: DifficultyLevelDefinition[] = [
  {
    level: 'nivel1',
    order: 1,
    shortLabel: 'N1 • Ápice',
    intensity: 'high',
    intensityLabel: 'apice',
    intensityPt: 'Ápice',
    clinicalDifficulty: 'Mais fácil',
    scoreRange: '0.78 – 1.00',
    description: 'Expressão explícita e nítida (mais fácil de reconhecer no jogo)',
  },
  {
    level: 'nivel2',
    order: 2,
    shortLabel: 'N2 • Moderada',
    intensity: 'medium',
    intensityLabel: 'moderada',
    intensityPt: 'Moderada',
    clinicalDifficulty: 'Intermediária',
    scoreRange: '0.58 – 0.78',
    description: 'Expressão moderada e equilibrada (dificuldade intermediária)',
  },
  {
    level: 'nivel3',
    order: 3,
    shortLabel: 'N3 • Sutil',
    intensity: 'low',
    intensityLabel: 'sutil',
    intensityPt: 'Sutil',
    clinicalDifficulty: 'Difícil',
    scoreRange: '0.35 – 0.58',
    description: 'Expressão sutil com menor contração muscular (nível difícil)',
  },
  {
    level: 'nivel4',
    order: 4,
    shortLabel: 'N4 • Mínima',
    intensity: 'minimal',
    intensityLabel: 'minima',
    intensityPt: 'Mínima',
    clinicalDifficulty: 'Mais difícil',
    scoreRange: '0.15 – 0.35',
    description: 'Microexpressão / sutileza mínima (mais difícil de reconhecer)',
  },
];

export type ParticipantAgeGroup = 'child' | 'teen' | 'adult' | 'senior' | 'unknown';

export const PARTICIPANT_AGE_GROUPS: { value: ParticipantAgeGroup; label: string }[] = [
  { value: 'unknown', label: 'Prefiro não informar' },
  { value: 'child', label: 'Criança (até 12 anos)' },
  { value: 'teen', label: 'Adolescente (13 a 17 anos)' },
  { value: 'adult', label: 'Adulto (18 a 59 anos)' },
  { value: 'senior', label: 'Idoso (60+ anos)' },
];

export type TargetUsage = 'game_phases' | 'assessment';

export const TARGET_USAGE_OPTIONS: { value: TargetUsage; label: string; description: string }[] = [
  {
    value: 'game_phases',
    label: 'Fases do Jogo',
    description: 'Usada nos treinos e minijogos das fases 1 a 9',
  },
  {
    value: 'assessment',
    label: 'Pré / Pós-teste',
    description: 'Usada no protocolo clínico de avaliação (1º acesso e Fase 10)',
  },
];

export type ReviewStatus = 'pending' | 'volunteer_approved' | 'approved' | 'rejected';

export function getEmotionDefinition(emotion: string): EmotionDefinition | undefined {
  const normalized = emotion.trim().toLowerCase() === 'supresa' ? 'surpresa' : emotion.trim().toLowerCase();
  return ALL_EMOTIONS.find((item) => item.id === normalized);
}

export function getDifficultyDefinition(level: string): DifficultyLevelDefinition {
  return (
    DIFFICULTY_LEVELS.find(
      (item) => item.level === level || item.intensityLabel === level || item.intensity === level
    ) || DIFFICULTY_LEVELS[1]
  );
}

export function getAgeGroupLabel(ageGroup?: string): string {
  return PARTICIPANT_AGE_GROUPS.find((item) => item.value === ageGroup)?.label || 'Não informado';
}
