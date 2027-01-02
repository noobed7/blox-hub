import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter, Link, Route, Routes, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useUnsavedGuard } from "@/hooks/useUnsavedGuard";
import Settings from "@/pages/Settings";
import { SETTINGS_QUERY_KEYS } from "@/hooks/useSettings";
import { settingsApi } from "@/lib/api";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/settings/DomainsManager", () => ({ DomainsManager: () => null }));
vi.mock("@/components/media/MediaPicker", () => ({ MediaPicker: () => null }));

afterEach(() => vi.restoreAllMocks());

const Form = () => {
  const [dirty, setDirty] = useState(false);
  useUnsavedGuard(dirty);
  return (
    <>
      <h1>form</h1>
      <button onClick={() => setDirty(true)}>type</button>
      <button onClick={() => setDirty(false)}>save</button>
      <Link to="/other">other</Link>
    </>
  );
};

const Home = () => {
  const navigate = useNavigate();
  return <button onClick={() => navigate("/form")}>open</button>;
};

const openForm = async () => {
  window.history.replaceState(null, "", "/");
  render(
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/form" element={<Form />} />
        <Route path="/other" element={<h1>other page</h1>} />
      </Routes>
    </BrowserRouter>
  );
  fireEvent.click(screen.getByText("open"));
};

const back = () => act(() => window.history.back());

it("asks on Back: stays when refused, leaves when accepted", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  await openForm();
  fireEvent.click(screen.getByText("type"));

  await back();
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
  expect(screen.getByText("form")).toBeInTheDocument();

  confirm.mockReturnValue(true);
  await back();
  await screen.findByText("open");
});

it("leaves on one Back after saving, without asking", async () => {
  const confirm = vi.spyOn(window, "confirm");
  await openForm();
  fireEvent.click(screen.getByText("type"));
  fireEvent.click(screen.getByText("save"));
  await waitFor(() => expect(window.history.state?.unsavedGuard).toBeFalsy());
  await back();
  await screen.findByText("open");
  expect(confirm).not.toHaveBeenCalled();
});

it("asks on in-app links, and Back from there returns to the form once", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  await openForm();
  fireEvent.click(screen.getByText("type"));

  fireEvent.click(screen.getByText("other"));
  expect(screen.getByText("form")).toBeInTheDocument();

  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByText("other"));
  await screen.findByText("other page");
  await back();
  await screen.findByText("form");
  await back();
  await screen.findByText("open");
});

it("does not overwrite unsaved settings with a refetch", async () => {
  const saved = { siteTitle: "Old", tagline: "", requireApproval: false } as never;
  vi.spyOn(settingsApi, "get").mockReturnValue(new Promise(() => {}));
  const client = new QueryClient();
  client.setQueryData(SETTINGS_QUERY_KEYS.detail(), saved);
  render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Settings />
      </BrowserRouter>
    </QueryClientProvider>
  );
  const title = screen.getByLabelText("Site Title") as HTMLInputElement;
  fireEvent.change(title, { target: { value: "Mine" } });
  act(() => {
    client.setQueryData(SETTINGS_QUERY_KEYS.detail(), { siteTitle: "Theirs", tagline: "" });
  });
  await screen.findByRole("alert");
  expect(title.value).toBe("Mine");
  fireEvent.click(screen.getByText("Discard mine and load the latest"));
  expect(title.value).toBe("Theirs");
});

it("does not ask when edited again right as the guard is released", async () => {
  const confirm = vi.spyOn(window, "confirm");
  await openForm();
  fireEvent.click(screen.getByText("type"));
  fireEvent.click(screen.getByText("save"));
  fireEvent.click(screen.getByText("type"));
  await waitFor(() => expect(window.history.state?.unsavedGuard).toBeTruthy());
  await act(() => new Promise((done) => setTimeout(done, 20)));
  expect(window.history.state?.unsavedGuard).toBeTruthy();
  expect(confirm).not.toHaveBeenCalled();
});
