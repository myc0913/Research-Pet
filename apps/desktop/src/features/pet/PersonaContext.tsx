import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import type { PetPersona, PetCopywritingPack, PetSkin } from "./personaTypes";
import {
  getActivePersona,
  getPersonaCopywritingPack,
  getPersonaSkin,
  setActivePersona as setModulePersona,
  listPersonas as listAllPersonas,
  initPersonaFromStorage,
  PERSONA_STORAGE_KEY,
} from "./copywriting";

interface PersonaContextValue {
  persona: PetPersona;
  copywritingPack: PetCopywritingPack;
  skin: PetSkin;
  personas: PetPersona[];
  setPersona: (personaId: string) => void;
}

const PersonaContext = createContext<PersonaContextValue | null>(null);

export function PersonaProvider({ children }: { children: ReactNode }) {
  const [persona, setPersonaState] = useState<PetPersona>(() => {
    initPersonaFromStorage();
    return getActivePersona();
  });

  const [copywritingPack, setCopywritingPack] = useState<PetCopywritingPack>(() =>
    getPersonaCopywritingPack(),
  );

  const [skin, setSkin] = useState<PetSkin>(() => getPersonaSkin());

  const [personas] = useState<PetPersona[]>(() => listAllPersonas());

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === PERSONA_STORAGE_KEY && e.newValue) {
        initPersonaFromStorage();
        setPersonaState(getActivePersona());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const setPersona = useCallback((personaId: string) => {
    setModulePersona(personaId);
    setPersonaState(getActivePersona());
    setCopywritingPack(getPersonaCopywritingPack());
    setSkin(getPersonaSkin());
  }, []);

  return (
    <PersonaContext.Provider value={{ persona, copywritingPack, skin, personas, setPersona }}>
      {children}
    </PersonaContext.Provider>
  );
}

export function usePersona(): PersonaContextValue {
  const ctx = useContext(PersonaContext);
  if (!ctx) {
    // Fallback for components rendered outside Provider (tests, dev)
    return {
      persona: getActivePersona(),
      copywritingPack: getPersonaCopywritingPack(),
      skin: getPersonaSkin(),
      personas: listAllPersonas(),
      setPersona: (id: string) => {
        setModulePersona(id);
      },
    };
  }
  return ctx;
}
