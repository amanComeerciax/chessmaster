/** Owner-only admin dashboard page. */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("@/lib/api", () => ({
  api: { getMe: jest.fn(), adminSummary: jest.fn(), adminUsers: jest.fn() },
}));
jest.mock("next/navigation", () => ({ notFound: jest.fn() }));

import AdminPage from "@/app/(app)/admin/page";
import { api } from "@/lib/api";
import { notFound } from "next/navigation";

const getMe = api.getMe as jest.Mock;
const adminSummary = api.adminSummary as jest.Mock;
const adminUsers = api.adminUsers as jest.Mock;

const summary = {
  total_users: 10, verified_users: 8, signups_7d: 3, signups_30d: 7,
  paying_users_active: 1, paying_users_ever: 1, revenue_paise: 99800,
  currency: "INR", conversion_pct: 50, abandoned_checkouts: 2, byok_users: 1,
  signups_by_source: [{ source: "reddit", signups: 4, paid: 1 }],
  weekly: [{ week_start: "2026-12-01", signups: 3, paid: 1 }],
};
const row = {
  id: "u1", email: "a@b.com", lichess_username: "li", chesscom_username: null,
  created_at: "2026-12-06T13:20:47Z", is_verified: true, is_superuser: false,
  signup_source: { utm_source: "reddit" }, is_premium: true, premium_active: true,
  premium_expires_at: "2027-01-06T13:20:47Z", paid_total_paise: 99800,
  payments_paid: 1, payments_created: 1, has_own_api_key: false, games_count: 12,
  last_synced_at: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  getMe.mockResolvedValue({ is_superuser: true });
  adminSummary.mockResolvedValue(summary);
  adminUsers.mockResolvedValue({ items: [row], total: 1, page: 1, page_size: 50 });
});

describe("AdminPage", () => {
  it("renders summary tiles", async () => {
    render(<AdminPage />);
    expect(await screen.findByText("₹998")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("renders user rows and filters", async () => {
    render(<AdminPage />);
    expect(await screen.findByText("a@b.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Paid" }));
    await waitFor(() =>
      expect(adminUsers).toHaveBeenCalledWith(expect.objectContaining({ filter: "paid" })),
    );
  });

  it("shows not found for non-admin", async () => {
    getMe.mockResolvedValue({ is_superuser: false });
    render(<AdminPage />);
    await waitFor(() => expect(notFound).toHaveBeenCalled());
    expect(adminSummary).not.toHaveBeenCalled();
  });

  it("formats times in IST", async () => {
    render(<AdminPage />);
    await screen.findByText("a@b.com");
    expect(screen.getByText(/6 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByText(/18:50/)).toBeInTheDocument();
  });
});
