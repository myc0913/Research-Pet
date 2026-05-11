import { useState } from "react";
import { HomePetPage } from "./pages/HomePetPage";
import { DocumentLibraryPage } from "./pages/DocumentLibraryPage";
import { DocumentDetailPage } from "./pages/DocumentDetailPage";
import { ProviderSettingsPage } from "./pages/ProviderSettingsPage";

type Page =
  | { name: "home" }
  | { name: "library" }
  | { name: "detail"; documentId: string }
  | { name: "settings" };

export function App() {
  const [page, setPage] = useState<Page>({ name: "home" });

  if (page.name === "library") {
    return (
      <DocumentLibraryPage
        onSelectDocument={(id) => setPage({ name: "detail", documentId: id })}
        onBackToHome={() => setPage({ name: "home" })}
      />
    );
  }

  if (page.name === "detail") {
    return (
      <DocumentDetailPage
        documentId={page.documentId}
        onBack={() => setPage({ name: "library" })}
        onGoToSettings={() => setPage({ name: "settings" })}
      />
    );
  }

  if (page.name === "settings") {
    return <ProviderSettingsPage onBack={() => setPage({ name: "home" })} />;
  }

  return (
    <HomePetPage
      onEnterLibrary={() => setPage({ name: "library" })}
      onEnterSettings={() => setPage({ name: "settings" })}
    />
  );
}
