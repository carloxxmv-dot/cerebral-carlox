import { notFound } from "next/navigation";
import HomePage from "@/components/workspace/home";
import AgentsPage from "@/components/workspace/agents";
import SocialPage from "@/components/workspace/social";
import SettingsPage from "@/components/workspace/settings";
import InsightsPage from "@/components/workspace/insights";
import DocumentsPage from "@/components/workspace/documents";
import BoardsPage from "@/components/workspace/boards";
import CapturePage from "@/components/workspace/capture";
import VideosPage from "@/components/workspace/videos";
import PortfolioPage from "@/components/workspace/portfolio";
import { StoriesBuilder } from "@/components/stories/builder";
import { ContentStudio } from "@/components/workspace/content-studio";
export default async function Page({
  params,
}: {
  params: Promise<{ route?: string[] }>;
}) {
  const { route = [] } = await params;
  const path = "/" + route.join("/");
  switch (path) {
    case "/":
      return <HomePage />;
    case "/agentes":
      return <AgentsPage view="general" />;
    case "/agentes/equipo":
      return <AgentsPage view="team" />;
    case "/agentes/skills-video":
      return <AgentsPage view="skills" />;
    case "/redes":
      return <SocialPage view="calendar" />;
    case "/redes/publicaciones":
      return <SocialPage view="posts" />;
    case "/redes/feed":
      return <SocialPage view="feed" />;
    case "/redes/stories":
      return <StoriesBuilder />;
    case "/redes/studio":
      return <ContentStudio />;
    case "/redes/tests":
      return <InsightsPage view="hooks" />;
    case "/redes/analitica":
      return <InsightsPage view="analytics" />;
    case "/pizarras":
      return <BoardsPage />;
    case "/documentos":
      return <DocumentsPage />;
    case "/captura":
      return <CapturePage />;
    case "/videos/youtube":
      return <VideosPage />;
    case "/portfolio":
      return <PortfolioPage />;
    case "/ajustes":
      return <SettingsPage />;
    default:
      notFound();
  }
}
