import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EmailCapture } from "../src/components/EmailCapture";
import { InlineEmail } from "../src/components/InlineEmail";

function withClient(ui: ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={qc}>{ui}</QueryClientProvider>;
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

test("submitting a valid email posts and shows confirmation", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(withClient(<EmailCapture />));
  await user.type(screen.getByLabelText(/State of Linux Distros/i), "me@example.com");
  await user.click(screen.getByRole("button", { name: /subscribe/i }));
  await waitFor(() => expect(screen.getByText(/check your inbox to confirm/i)).toBeInTheDocument());
  expect(screen.getByText(/me@example\.com/)).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ email: "me@example.com", source: "footer" });
});

test("an invalid email shows an error and sends no request", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(withClient(<EmailCapture />));
  await user.type(screen.getByLabelText(/State of Linux Distros/i), "nope");
  await user.click(screen.getByRole("button", { name: /subscribe/i }));
  expect(screen.getByRole("alert")).toHaveTextContent(/doesn't look like an email address/i);
  const input = screen.getByLabelText(/State of Linux Distros/i);
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAttribute("aria-describedby", screen.getByRole("alert").id);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("an inline form sends its own source and has its own field id", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(withClient(<><EmailCapture /><InlineEmail source="gta-vi" title="Hear when PC news lands" text="Monthly." /></>));
  const fields = screen.getAllByRole("textbox");
  expect(new Set(fields.map((f) => f.id)).size).toBe(fields.length);
  expect(screen.getByRole("region", { name: "Hear when PC news lands" })).toBeInTheDocument();
  await user.type(screen.getByLabelText(/monthly LinuxStatistics report/i), "me@example.com");
  await user.click(screen.getAllByRole("button", { name: /subscribe/i })[1]!);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ email: "me@example.com", source: "gta-vi" });
});
