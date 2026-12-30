// @vitest-environment happy-dom
// Tests for Combobox keyboard behaviour.
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import Combobox from "./Combobox";

function Example() {
  const [value, setValue] = useState("");
  return <Combobox label="Make" value={value} onChange={setValue} options={["Ford", "Ferrari", "Fiat"]} />;
}

async function type(keys: string) {
  render(<Example />);
  const input = screen.getByRole("combobox", { name: "Make" });
  await userEvent.click(input);
  await userEvent.keyboard(keys);
  return input;
}

describe("Combobox", () => {
  it("keeps the typed text on Enter when nothing is highlighted", async () => {
    expect(await type("F{Enter}")).toHaveValue("F");
  });

  it("picks the highlighted option on Enter", async () => {
    expect(await type("F{ArrowDown}{ArrowDown}{Enter}")).toHaveValue("Ferrari");
  });

  it("wraps to the last option with the up arrow", async () => {
    expect(await type("{ArrowUp}{Enter}")).toHaveValue("Fiat");
  });

  it("keeps the typed text on Tab even when an option is highlighted", async () => {
    expect(await type("F{ArrowDown}{Tab}")).toHaveValue("F");
  });

  it("closes the list on Tab", async () => {
    await type("F{Tab}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("points assistive technology at the highlighted option", async () => {
    const input = await type("{ArrowDown}");
    expect(input).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Ford" }).id);
  });

  it("clears the highlight when the text changes", async () => {
    expect(await type("{ArrowDown}F")).not.toHaveAttribute("aria-activedescendant");
  });
});
