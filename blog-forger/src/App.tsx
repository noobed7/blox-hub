import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import BlogBuilder from "./pages/BlogBuilder";
import Pages from "./pages/Pages";
import Comments from "./pages/Comments";
import Media from "./pages/Media";
import Categories from "./pages/Categories";
import Collections from "./pages/Collections";
import CollectionEntries from "./pages/CollectionEntries";
import EntryEditor from "./pages/EntryEditor";
import Feedback from "./pages/Feedback";
import Settings from "./pages/Settings";
import Design from "./pages/Design";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/blog-builder" element={<BlogBuilder />} />
          <Route path="/pages" element={<Pages />} />
          <Route path="/comments" element={<Comments />} />
          <Route path="/media" element={<Media />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/collections" element={<Collections />} />
          <Route
            path="/collections/:collectionId/entries"
            element={<CollectionEntries />}
          />
          <Route
            path="/collections/:collectionId/entries/new"
            element={<EntryEditor />}
          />
          <Route
            path="/collections/:collectionId/entries/:entryId"
            element={<EntryEditor />}
          />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/design" element={<Design />} />
          <Route path="/settings" element={<Settings />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
