import { useState, useEffect } from "react";
import { PersonaProvider } from "./features/pet/PersonaContext";
import { HomePetPage } from "./pages/HomePetPage";
import { DocumentLibraryPage } from "./pages/DocumentLibraryPage";
import { DocumentDetailPage } from "./pages/DocumentDetailPage";
import { ProviderSettingsPage } from "./pages/ProviderSettingsPage";
import { ProjectListPage } from "./pages/ProjectListPage";
import { ProjectDetailPage } from "./pages/ProjectDetailPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { MiniPetView } from "./features/pet/MiniPetView";
import { isOnboardingCompleted } from "./features/onboarding/onboardingState";

/** Detect if running in the mini pet floating window. */
function isMiniPetWindow(): boolean {
  return window.location.search.includes("window=pet");
}

type DetailBackTo =
  | { kind: "library" }
  | { kind: "project"; projectId: string; projectName: string };

type Page =
  | { name: "home" }
  | { name: "library" }
  | { name: "detail"; documentId: string; backTo: DetailBackTo }
  | { name: "settings" }
  | { name: "projects" }
  | { name: "project-detail"; projectId: string };

export function App() {
  const [petMode, setPetMode] = useState<boolean | null>(null);
  const [onboardingDone, setOnboardingDone] = useState(() => isOnboardingCompleted());

  useEffect(() => {
    setPetMode(isMiniPetWindow());
  }, []);

  // While detecting window mode, render nothing (avoids flash)
  if (petMode === null) {
    return null;
  }

  // Mini pet floating window — render only the pet companion
  if (petMode) {
    return <MiniPetView />;
  }

  // First-run onboarding — show before main app
  if (!onboardingDone) {
    return <OnboardingPage onEnterApp={() => setOnboardingDone(true)} />;
  }

  // Main research workspace window — normal routing
  return <MainApp />;
}

function MainApp() {
  const [page, setPage] = useState<Page>({ name: "home" });

  let content: React.ReactNode;
  if (page.name === "library") {
    content = (
      <DocumentLibraryPage
        onSelectDocument={(id) =>
          setPage({ name: "detail", documentId: id, backTo: { kind: "library" } })
        }
        onBackToHome={() => setPage({ name: "home" })}
      />
    );
  } else if (page.name === "detail") {
    const handleDetailBack = () => {
      const bt = page.backTo;
      if (bt.kind === "project") {
        setPage({ name: "project-detail", projectId: bt.projectId });
      } else {
        setPage({ name: "library" });
      }
    };
    content = (
      <DocumentDetailPage
        documentId={page.documentId}
        backTo={page.backTo}
        onBack={handleDetailBack}
        onGoToSettings={() => setPage({ name: "settings" })}
      />
    );
  } else if (page.name === "settings") {
    content = <ProviderSettingsPage onBack={() => setPage({ name: "home" })} />;
  } else if (page.name === "projects") {
    content = (
      <ProjectListPage
        onOpenProject={(id) => setPage({ name: "project-detail", projectId: id })}
        onBack={() => setPage({ name: "home" })}
      />
    );
  } else if (page.name === "project-detail") {
    content = (
      <ProjectDetailPage
        projectId={page.projectId}
        onBack={() => setPage({ name: "projects" })}
        onOpenDocument={(docId, projectName) =>
          setPage({
            name: "detail",
            documentId: docId,
            backTo: { kind: "project", projectId: page.projectId, projectName },
          })
        }
      />
    );
  } else {
    content = (
      <HomePetPage
        onEnterLibrary={() => setPage({ name: "library" })}
        onEnterSettings={() => setPage({ name: "settings" })}
        onEnterProjects={() => setPage({ name: "projects" })}
      />
    );
  }

  return <PersonaProvider>{content}</PersonaProvider>;
}
