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
import { notifyPetPersonaChanged, buildPayload } from "./personaSync";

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
        setCopywritingPack(getPersonaCopywritingPack());
        setSkin(getPersonaSkin());
      }
    };
    window.addEventListener("storage", handleStorage);

    // Custom event for same-window sync (persona selector → provider)
    const handlePersonaSync = () => {
      initPersonaFromStorage();
      setPersonaState(getActivePersona());
      setCopywritingPack(getPersonaCopywritingPack());
      setSkin(getPersonaSkin());
    };
    window.addEventListener("research_pet:persona_sync", handlePersonaSync);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("research_pet:persona_sync", handlePersonaSync);
    };
  }, []);

  const setPersona = useCallback((personaId: string) => {
    setModulePersona(personaId);
    const nextPersona = getActivePersona();
    setPersonaState(nextPersona);
    setCopywritingPack(getPersonaCopywritingPack());
    setSkin(getPersonaSkin());
    // Notify same-window listeners and trigger cross-window storage event
    notifyPetPersonaChanged(buildPayload(nextPersona));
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
        const nextPersona = getActivePersona();
        notifyPetPersonaChanged(buildPayload(nextPersona));
      },
    };
  }
  return ctx;
}
