import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RatingWidget } from "../src/components/RatingWidget";

afterEach(cleanup);

test("with hosted sign-in, one button opens it and the lead names the sign-in methods", () => {
  const onSignIn = vi.fn();
  render(<RatingWidget me={null} mine={null} onSave={vi.fn()} onDelete={vi.fn()} onSignIn={onSignIn} />);
  expect(screen.getByText(/Sign in to rate, review/i)).toHaveTextContent(/email, GitHub, Google or GitLab/);
  expect(screen.getByText(/never post anything on your behalf/i)).toBeInTheDocument();
  const button = screen.getByRole("button", { name: "Sign in to rate" });
  expect(button).toBeEnabled();
  button.click();
  expect(onSignIn).toHaveBeenCalledOnce();
  expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
});

test("the dev login shows as a button when hosted sign-in is off", () => {
  const onDevLogin = vi.fn();
  render(
    <RatingWidget me={null} mine={null} onSave={vi.fn()} onDelete={vi.fn()} providers={[{ slug: "dev", displayName: "Dev login" }]} onDevLogin={onDevLogin} />,
  );
  screen.getByRole("button", { name: "Sign in with Dev login" }).click();
  expect(onDevLogin).toHaveBeenCalledOnce();
});

test("with no sign-in providers configured, shows a disabled button that says sign-in is coming", () => {
  render(<RatingWidget me={null} mine={null} onSave={vi.fn()} onDelete={vi.fn()} providers={[]} />);
  const button = screen.getByRole("button", { name: "Sign in to rate" });
  expect(button).toBeDisabled();
  expect(button).toHaveAccessibleDescription(/coming soon/i);
});

test("logged-in users see the star controls", () => {
  render(
    <RatingWidget
      me={{ id: 1, provider: "github", username: "octocat", avatarUrl: null, role: "user" }}
      mine={null}
      onSave={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
  expect(screen.getByRole("group", { name: /your rating/i })).toBeInTheDocument();
  expect(screen.getByLabelText("I use this")).toBeInTheDocument();
});

const me = { id: 1, provider: "github" as const, username: "octocat", avatarUrl: null, role: "user" as const };

test("after saving, confirms and explains when the score updates", () => {
  render(
    <RatingWidget
      me={me}
      mine={{ rating: 5, usesIt: false, reviewBody: null }}
      onSave={vi.fn()}
      onDelete={vi.fn()}
      saved
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent(/thanks/i);
});

test("a failed save shows an alert, and a 401 asks the user to sign in again", () => {
  const { rerender } = render(
    <RatingWidget me={me} mine={null} onSave={vi.fn()} onDelete={vi.fn()} saveError={{ status: 503 }} />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save. Please try again.");
  rerender(<RatingWidget me={me} mine={null} onSave={vi.fn()} onDelete={vi.fn()} saveError={{ status: 401 }} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Please sign in again.");
  rerender(<RatingWidget me={me} mine={null} onSave={vi.fn()} onDelete={vi.fn()} saveError={{ status: 429 }} />);
  expect(screen.getByRole("alert")).toHaveTextContent(/wait a minute/);
  rerender(<RatingWidget me={me} mine={null} onSave={vi.fn()} onDelete={vi.fn()} saveError={{ status: 403 }} />);
  expect(screen.getByRole("alert")).toHaveTextContent(/too new to rate/);
});

test("the error clears once a save succeeds", () => {
  const { rerender } = render(
    <RatingWidget me={me} mine={null} onSave={vi.fn()} onDelete={vi.fn()} saveError={{ status: 429 }} />,
  );
  expect(screen.getByRole("alert")).toBeInTheDocument();
  rerender(<RatingWidget me={me} mine={null} onSave={vi.fn()} onDelete={vi.fn()} saveError={null} saved />);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(/thanks/i);
});
