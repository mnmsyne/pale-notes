import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { useUIStore } from '@/stores/ui'
import { StoryState } from '@/types/story'

export interface AspectState {
  lantern: number
  forge: number
  edge: number
  winter: number
  heart: number
  grail: number
  moth: number
  knock: number
}

export interface ResourceState {
  funds: number
  health: number
  maxHealth: number
  sanity: number
  maxSanity: number
}

export interface Item {
  id: string
  name: string
  description: string
  tags: string[]
}

export interface Lore {
  id: string
  name: string
  description: string
  principle: keyof AspectState
  level: number // Added level
}

export interface Rite {
  id: string
  name: string
  description: string
  requirements: string[]
}

export interface Language {
  id: string
  name: string
  description: string
  script: string
}

export interface Character {
  id: string
  name: string
  description: string
  relationship: string
  status: string
  location?: string
  stats?: Partial<AspectState> // Added stats for followers
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp?: number
}

export interface GameTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

export interface Fact {
  id: string
  name: string
  description: string
}

export interface LocationInfo {
  id: string
  name: string
  description: string
  isUnlocked: boolean
}

export interface GameState {
  resources: ResourceState
  aspects: AspectState
  inventory: Item[]
  lores: Lore[]
  rites: Rite[]
  languages: Language[]
  characters: Character[]
  locations: LocationInfo[] // New: Track known locations
  unlockedDoors: string[]
  stage: string
  location: string
  time: GameTime
  identity: string
  history: ChatMessage[]
  summary: string // New: Narrative summary
  tags: string[]
  story: StoryState
  currentOptions: any[] // Persisted options
  isGameStarted: boolean
  knownFacts: string[] // Deprecated: use facts instead
  facts: Fact[] // New: Store full fact objects
  readBooks: string[]
  masteredLores: string[] // Deprecated: use lores instead
  
  // Player Profile
  playerName: string
  playerGender: 'male' | 'female' | 'other'
  playerAppearance: string
  playerDescription: string
  
  // Anti-Railroading
  turnsSinceLastMajorEvent: number

  // Actions
  setPlayerProfile: (name: string, gender: 'male' | 'female' | 'other', appearance: string, description: string) => void
  incrementTurnCounter: () => void
  resetTurnCounter: () => void

  setResources: (resources: Partial<ResourceState>) => void
  modifyResource: (key: keyof ResourceState, amount: number) => void
  setAspects: (aspects: Partial<AspectState>) => void
  addItem: (item: Item) => void
  removeItem: (itemId: string) => void
  addCharacter: (character: Character) => void
  updateCharacter: (id: string, updates: Partial<Character>) => void
  addLocationInfo: (location: LocationInfo) => void // New action
  addRite: (rite: Rite) => void
  addLanguage: (language: Language) => void
  unlockDoor: (door: string) => void
  addTag: (tag: string) => void
  setLocation: (location: string) => void
  setTime: (time: Partial<GameTime>) => void
  advanceTime: (minutes: number) => void
  setIdentity: (identity: string) => void
  addHistory: (message: ChatMessage) => void
  updateSummary: (summary: string) => void
  startGame: () => void
  resetGame: () => void
  returnToTitle: () => void
  
  // Story Actions
  setStoryState: (state: Partial<StoryState>) => void
  completeEvent: (eventId: string) => void
  setOrigin: (origin: StoryState['origin']) => void
  addFact: (fact: string | Fact) => void // Updated to support dynamic facts
  markBookAsRead: (bookId: string) => void
  markLoreAsMastered: (lore: string | Lore) => void // Updated to support dynamic lores
  setCurrentOptions: (options: any[]) => void
  
  // Snapshot Actions
  lastStateSnapshot: SerializableGameState | null
  saveSnapshot: () => void
  restoreSnapshot: () => void
  exportData: () => string
  importData: (json: string) => boolean
}

export const SERIALIZABLE_GAME_STATE_KEYS = [
  'resources',
  'aspects',
  'inventory',
  'lores',
  'rites',
  'languages',
  'characters',
  'locations',
  'unlockedDoors',
  'stage',
  'location',
  'time',
  'identity',
  'history',
  'summary',
  'tags',
  'story',
  'currentOptions',
  'isGameStarted',
  'knownFacts',
  'facts',
  'readBooks',
  'masteredLores',
  'playerName',
  'playerGender',
  'playerAppearance',
  'playerDescription',
  'turnsSinceLastMajorEvent'
] as const

type SerializableGameStateKey = (typeof SERIALIZABLE_GAME_STATE_KEYS)[number]
export type SerializableGameState = Pick<GameState, SerializableGameStateKey>

export function pickGameData(
  state: Pick<GameState, SerializableGameStateKey>
): SerializableGameState {
  return Object.fromEntries(
    SERIALIZABLE_GAME_STATE_KEYS.map((key) => [key, state[key]])
  ) as SerializableGameState
}

const RESOURCE_KEYS = ['funds', 'health', 'maxHealth', 'sanity', 'maxSanity'] as const
const ASPECT_KEYS = ['lantern', 'forge', 'edge', 'winter', 'heart', 'grail', 'moth', 'knock'] as const

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string')

const hasStringFields = (value: unknown, fields: readonly string[]): boolean =>
  isRecord(value) && fields.every((field) => typeof value[field] === 'string')

const hasNumericFields = (value: unknown, fields: readonly string[]): boolean =>
  isRecord(value) && fields.every((field) => isFiniteNumber(value[field]))

function isSerializableGameState(value: unknown): value is SerializableGameState {
  if (!isRecord(value)) return false
  if (!SERIALIZABLE_GAME_STATE_KEYS.every((key) => Object.prototype.hasOwnProperty.call(value, key))) {
    return false
  }

  if (!hasNumericFields(value.resources, RESOURCE_KEYS)) return false
  if (!hasNumericFields(value.aspects, ASPECT_KEYS)) return false
  if (!hasNumericFields(value.time, ['year', 'month', 'day', 'hour', 'minute'])) return false

  if (!Array.isArray(value.inventory) || !value.inventory.every((item) =>
    hasStringFields(item, ['id', 'name', 'description']) && isStringArray(item.tags)
  )) return false

  if (!Array.isArray(value.characters) || !value.characters.every((character) =>
    hasStringFields(character, ['id', 'name', 'description', 'relationship', 'status']) &&
    (character.location === undefined || typeof character.location === 'string') &&
    (character.stats === undefined || (
      isRecord(character.stats) && Object.entries(character.stats).every(([key, stat]) =>
        ASPECT_KEYS.includes(key as keyof AspectState) && isFiniteNumber(stat)
      )
    ))
  )) return false

  if (!Array.isArray(value.history) || !value.history.every((message) =>
    isRecord(message) &&
    (message.role === 'user' || message.role === 'assistant' || message.role === 'system') &&
    typeof message.content === 'string' &&
    (message.timestamp === undefined || isFiniteNumber(message.timestamp))
  )) return false

  if (!isRecord(value.story) || typeof value.story.currentChapter !== 'number' ||
      !Number.isInteger(value.story.currentChapter) || value.story.currentChapter < 0 ||
      !(value.story.chapterTitle === null || typeof value.story.chapterTitle === 'string') ||
      !isStringArray(value.story.completedEvents) ||
      !(value.story.activeEventId === null || typeof value.story.activeEventId === 'string') ||
      !isRecord(value.story.flags) || !Object.values(value.story.flags).every((flag) => typeof flag === 'boolean') ||
      !(value.story.origin === null || value.story.origin === 'rich' || value.story.origin === 'doctor' || value.story.origin === 'detective') ||
      !(value.story.childhood === null || typeof value.story.childhood === 'string') ||
      !(value.story.uniqueTrait === null || typeof value.story.uniqueTrait === 'string')) return false

  if (!Array.isArray(value.lores) || !value.lores.every((lore) =>
    hasStringFields(lore, ['id', 'name', 'description']) &&
    ASPECT_KEYS.includes(lore.principle as keyof AspectState) && isFiniteNumber(lore.level)
  )) return false
  if (!Array.isArray(value.rites) || !value.rites.every((rite) =>
    hasStringFields(rite, ['id', 'name', 'description']) && isStringArray(rite.requirements)
  )) return false
  if (!Array.isArray(value.languages) || !value.languages.every((language) =>
    hasStringFields(language, ['id', 'name', 'description', 'script'])
  )) return false
  if (!Array.isArray(value.locations) || !value.locations.every((location) =>
    hasStringFields(location, ['id', 'name', 'description']) && typeof location.isUnlocked === 'boolean'
  )) return false
  if (!Array.isArray(value.facts) || !value.facts.every((fact) =>
    hasStringFields(fact, ['id', 'name', 'description'])
  )) return false
  if (!Array.isArray(value.currentOptions) || !value.currentOptions.every((option) =>
    hasStringFields(option, ['id', 'text'])
  )) return false

  if (!isStringArray(value.unlockedDoors) || !isStringArray(value.tags) ||
      !isStringArray(value.knownFacts) || !isStringArray(value.readBooks) ||
      !isStringArray(value.masteredLores)) return false

  if (typeof value.stage !== 'string' || typeof value.location !== 'string' ||
      typeof value.identity !== 'string' || typeof value.summary !== 'string' ||
      typeof value.isGameStarted !== 'boolean' || typeof value.playerName !== 'string' ||
      !(value.playerGender === 'male' || value.playerGender === 'female' || value.playerGender === 'other') ||
      typeof value.playerAppearance !== 'string' || typeof value.playerDescription !== 'string' ||
      typeof value.turnsSinceLastMajorEvent !== 'number' ||
      !Number.isInteger(value.turnsSinceLastMajorEvent) || value.turnsSinceLastMajorEvent < 0) return false

  return true
}

const cloneGameData = (state: Pick<GameState, SerializableGameStateKey>): SerializableGameState =>
  JSON.parse(JSON.stringify(pickGameData(state))) as SerializableGameState

const INITIAL_STATE = {
  resources: {
    funds: 0,
    health: 3,
    maxHealth: 3,
    sanity: 3,
    maxSanity: 3
  },
  aspects: {
    lantern: 0,
    forge: 0,
    edge: 0,
    winter: 0,
    heart: 0,
    grail: 0,
    moth: 0,
    knock: 0
  },
  inventory: [],
  lores: [],
  rites: [],
  languages: [],
  characters: [],
  locations: [],
  unlockedDoors: [],
  stage: 'init',
  location: 'London',
  time: {
    year: 1920,
    month: 11,
    day: 2,
    hour: 19,
    minute: 0
  },
  identity: 'Civilian',
  history: [],
  summary: '',
  tags: [],
  isGameStarted: false,
  currentOptions: [],
  knownFacts: [],
  facts: [],
  readBooks: [],
  masteredLores: [],
  lastStateSnapshot: null,
  story: {
    currentChapter: 0,
    chapterTitle: null,
    completedEvents: [],
    activeEventId: null,
    flags: {},
    origin: null,
    childhood: null,
    uniqueTrait: null
  },
  playerName: 'Unknown',
  playerGender: 'other' as 'male' | 'female' | 'other',
  playerAppearance: 'A figure shrouded in mist.',
  playerDescription: '',
  turnsSinceLastMajorEvent: 0
};

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,
      
      setPlayerProfile: (name, gender, appearance, description) => set({ playerName: name, playerGender: gender, playerAppearance: appearance, playerDescription: description }),
      incrementTurnCounter: () => set((state) => ({ turnsSinceLastMajorEvent: state.turnsSinceLastMajorEvent + 1 })),
      resetTurnCounter: () => set({ turnsSinceLastMajorEvent: 0 }),

      setResources: (res) => set((state) => ({ resources: { ...state.resources, ...res } })),
      modifyResource: (key, amount) => set((state) => ({
        resources: {
          ...state.resources,
          [key]: Math.max(0, (state.resources[key] || 0) + amount)
        }
      })),
      setAspects: (aspects) => set((state) => ({ aspects: { ...state.aspects, ...aspects } })),
      addItem: (item) => set((state) => {
        const existingItemIndex = state.inventory.findIndex(i => i.id === item.id);
        if (existingItemIndex >= 0) {
          // Update existing item
          const newInventory = [...state.inventory];
          newInventory[existingItemIndex] = item;
          return { inventory: newInventory };
        }
        // Add new item
        return { inventory: [...state.inventory, item] };
      }),
      removeItem: (itemId) => set((state) => ({ inventory: state.inventory.filter(i => i.id !== itemId) })),
      addCharacter: (char) => set((state) => ({ characters: [...state.characters, char] })),
      updateCharacter: (id, updates) => set((state) => ({
        characters: state.characters.map(c => c.id === id ? { ...c, ...updates } : c)
      })),
      addLocationInfo: (loc) => set((state) => {
        const existingIndex = state.locations.findIndex(l => l.id === loc.id);
        if (existingIndex >= 0) {
            const newLocations = [...state.locations];
            newLocations[existingIndex] = { ...newLocations[existingIndex], ...loc };
            return { locations: newLocations };
        }
        return { locations: [...state.locations, loc] };
      }),
      addRite: (rite) => set((state) => ({ rites: [...state.rites, rite] })),
      addLanguage: (lang) => set((state) => ({ languages: [...state.languages, lang] })),
      unlockDoor: (door) => set((state) => ({ unlockedDoors: [...state.unlockedDoors, door] })),
      addTag: (tag) => set((state) => ({ tags: [...state.tags, tag] })),
      setLocation: (loc) => set({ location: loc }),
      setTime: (time) => set((state) => ({ time: { ...state.time, ...time } })),
      advanceTime: (minutes) => set((state) => {
        const newTime = { ...state.time };
        newTime.minute += minutes;
        while (newTime.minute >= 60) {
          newTime.minute -= 60;
          newTime.hour += 1;
        }
        while (newTime.hour >= 24) {
          newTime.hour -= 24;
          newTime.day += 1;
          // Simplified month logic for now (30 days per month)
          if (newTime.day > 30) {
            newTime.day = 1;
            newTime.month += 1;
          }
          if (newTime.month > 12) {
            newTime.month = 1;
            newTime.year += 1;
          }
        }
        return { time: newTime };
      }),
      setIdentity: (identity) => set({ identity }),
      addHistory: (msg) => set((state) => ({ history: [...state.history, msg] })),
      updateSummary: (summary) => set({ summary }),
      startGame: () => set({ isGameStarted: true }),
      resetGame: () => {
        set({ ...INITIAL_STATE });
        try { useUIStore.setState({ autoFollow: true }); } catch (e) { /* ignore */ }
      },
      returnToTitle: () => set({ isGameStarted: false }),
      
      setStoryState: (storyUpdate) => set((state) => ({
        story: {
          ...state.story,
          ...storyUpdate
        }
      })),
      completeEvent: (eventId) => set((state) => ({ 
        story: { 
          ...state.story, 
          completedEvents: [...state.story.completedEvents, eventId]
          // activeEventId: null
        } 
      })),
      setOrigin: (origin) => set((state) => ({ story: { ...state.story, origin } })),
      addFact: (fact) => set((state) => {
        const factId = typeof fact === 'string' ? fact : fact.id;
        // Check if already known
        if (state.knownFacts.includes(factId)) return state;
        
        // If it's a full object, add to facts array
        const newFacts = typeof fact === 'string' ? state.facts : [...state.facts, fact];
        
        return { 
          knownFacts: [...state.knownFacts, factId],
          facts: newFacts
        };
      }),
      markBookAsRead: (bookId) => set((state) => {
        if (state.readBooks.includes(bookId)) return state;
        return { readBooks: [...state.readBooks, bookId] };
      }),
      markLoreAsMastered: (lore) => set((state) => {
        const loreId = typeof lore === 'string' ? lore : lore.id;
        if (state.masteredLores.includes(loreId)) return state;
        
        const newLores = typeof lore === 'string' ? state.lores : [...state.lores, lore];
        
        return { 
          masteredLores: [...state.masteredLores, loreId],
          lores: newLores
        };
      }),
      setCurrentOptions: (options) => set({ currentOptions: options }),

      saveSnapshot: () => set((state) => ({ lastStateSnapshot: cloneGameData(state) })),

      // Export current game data as a JSON string (only data, no functions)
      exportData: () => JSON.stringify(pickGameData(get()), null, 2),

      // Import only complete, structurally valid data produced by exportData().
      importData: (jsonStr: string) => {
        try {
          const parsed: unknown = JSON.parse(jsonStr)
          if (!isSerializableGameState(parsed)) return false

          set({ ...cloneGameData(parsed), lastStateSnapshot: null })
          try { useUIStore.setState({ autoFollow: true }); } catch (e) { /* ignore */ }
          return true
        } catch (e) {
          return false
        }
      },

      restoreSnapshot: () => set((state) => {
        if (!state.lastStateSnapshot) return state;
        return { ...state.lastStateSnapshot, lastStateSnapshot: null };
      })
    }),
    {
      name: 'pale-notes-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => {
        // Exclude isGameStarted so we always land on StartScreen
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { isGameStarted, ...rest } = state
        return rest
      }
    }
  )
)
