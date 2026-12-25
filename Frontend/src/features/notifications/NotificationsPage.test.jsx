import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useAuthStore } from "../../app/store";
import { renderWithProviders } from "../../test/renderWithProviders";
import { fetchNotifications } from "./api";
import NotificationsPage from "./NotificationsPage";

const mocks = vi.hoisted(() => ({
  fetchNotifications: vi.fn(),
  deleteNotification: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
  markNotificationUnread: vi.fn(),
}));

vi.mock("./api", () => mocks);
vi.mock("./NotificationsProvider", () => ({
  useNotifications: () => ({
    unreadCount: 1,
    connectionState: "demo",
    soundEnabled: false,
    setSoundEnabled: vi.fn(),
  }),
}));

describe("NotificationsPage", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: "test-token",
      user: { id: "youth-1", role: "youth" },
    });
    vi.mocked(fetchNotifications).mockResolvedValue({
      items: [
        {
          id: "training-1",
          title: "Training notice",
          body: "Applications are open.",
          type: "training",
          isRead: false,
          createdAt: "2026-01-15T10:00:00Z",
        },
        {
          id: "job-1",
          title: "Job notice",
          body: "A new job opportunity is available.",
          type: "job",
          isRead: true,
          createdAt: "2026-01-14T10:00:00Z",
        },
      ],
      unreadCount: 1,
    });
  });

  it("loads the notification list and filters it by category", async () => {
    renderWithProviders(<NotificationsPage />);

    expect(await screen.findByText("Training notice")).toBeInTheDocument();
    expect(screen.getByText("Job notice")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Trainings" }));

    expect(screen.getByText("Training notice")).toBeInTheDocument();
    expect(screen.queryByText("Job notice")).not.toBeInTheDocument();
  });

  it("routes read and unread actions to the matching API mutations", async () => {
    renderWithProviders(<NotificationsPage />);

    await screen.findByText("Training notice");
    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark as unread" }));

    await waitFor(() =>
      expect(mocks.markNotificationRead).toHaveBeenCalledWith("training-1"),
    );
    await waitFor(() =>
      expect(mocks.markNotificationUnread).toHaveBeenCalledWith("job-1"),
    );
  });
});
