import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useLocation } from "react-router-dom";
import { renderWithProviders } from "../../test/renderWithProviders";
import OpportunityListPage from "./OpportunityListPage";

const mocks = vi.hoisted(() => ({
  fetchOpportunities: vi.fn(),
  fetchItdas: vi.fn(),
}));
vi.mock("./api", () => ({ fetchOpportunities: mocks.fetchOpportunities }));
vi.mock("../itda/api", () => ({ fetchItdas: mocks.fetchItdas }));

function LocationProbe() {
  const location = useLocation();
  return (
    <output aria-label="Current route">{`${location.pathname}${location.search}`}</output>
  );
}

describe("OpportunityListPage URL filters", () => {
  beforeEach(() => {
    mocks.fetchOpportunities.mockResolvedValue({
      items: [],
      pagination: { page: 1, total: 0, totalPages: 0 },
    });
    mocks.fetchItdas.mockResolvedValue({
      items: [{ id: "itda-1", name: "Paderu" }],
    });
  });
  afterEach(() => vi.clearAllMocks());

  it("keeps filters in the URL and resets pagination when search changes", async () => {
    renderWithProviders(
      <>
        <OpportunityListPage />
        <LocationProbe />
      </>,
      {
        route: "/opportunities?q=old&itda=itda-1&page=3",
      },
    );

    const search = screen.getByRole("searchbox", {
      name: "Search opportunities",
    });
    fireEvent.change(search, { target: { value: "new query" } });

    await waitFor(() => {
      expect(screen.getByLabelText("Current route").textContent).toContain(
        "q=new+query",
      );
    });
    expect(screen.getByLabelText("Current route").textContent).toContain(
      "itda=itda-1",
    );
    expect(screen.getByLabelText("Current route").textContent).not.toContain(
      "page=",
    );
    await waitFor(() =>
      expect(mocks.fetchOpportunities).toHaveBeenCalledWith(
        expect.objectContaining({ q: "new query", itda: "itda-1", page: 1 }),
      ),
    );
  });
});
