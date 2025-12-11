/**
 * Tests for lib/utils/staff.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  getRoleBadgeColor,
  getRoleLabel,
  getRoleIcon,
  getRoleAccentColor,
  getRoleAvatarBg,
  getRoleIconColor,
  canEditStaff,
  canDeleteStaff,
  canToggleActive,
  isEditingSelf,
} from "@/lib/utils/staff";
import { Shield, UserCog, User as UserIcon } from "lucide-react";
import type { User, UserRole } from "@/lib/types";

describe("getRoleBadgeColor", () => {
  it("should return purple gradient for super_admin", () => {
    const result = getRoleBadgeColor("super_admin");
    expect(result).toContain("purple");
    expect(result).toContain("gradient");
  });

  it("should return blue gradient for branch_admin", () => {
    const result = getRoleBadgeColor("branch_admin");
    expect(result).toContain("blue");
    expect(result).toContain("gradient");
  });

  it("should return gray gradient for staff", () => {
    const result = getRoleBadgeColor("staff");
    expect(result).toContain("gray");
    expect(result).toContain("gradient");
  });
});

describe("getRoleLabel", () => {
  it("should return 'Super Admin' for super_admin", () => {
    expect(getRoleLabel("super_admin")).toBe("Super Admin");
  });

  it("should return 'Branch Admin' for branch_admin", () => {
    expect(getRoleLabel("branch_admin")).toBe("Branch Admin");
  });

  it("should return 'Staff' for staff", () => {
    expect(getRoleLabel("staff")).toBe("Staff");
  });
});

describe("getRoleIcon", () => {
  it("should return Shield icon for super_admin", () => {
    const Icon = getRoleIcon("super_admin");
    expect(Icon).toBe(Shield);
  });

  it("should return UserCog icon for branch_admin", () => {
    const Icon = getRoleIcon("branch_admin");
    expect(Icon).toBe(UserCog);
  });

  it("should return User icon for staff", () => {
    const Icon = getRoleIcon("staff");
    expect(Icon).toBe(UserIcon);
  });
});

describe("getRoleAccentColor", () => {
  it("should return purple gradient for super_admin", () => {
    const result = getRoleAccentColor("super_admin");
    expect(result).toContain("purple");
    expect(result).toContain("gradient");
  });

  it("should return blue gradient for branch_admin", () => {
    const result = getRoleAccentColor("branch_admin");
    expect(result).toContain("blue");
    expect(result).toContain("gradient");
  });

  it("should return gray gradient for staff", () => {
    const result = getRoleAccentColor("staff");
    expect(result).toContain("gray");
    expect(result).toContain("gradient");
  });
});

describe("getRoleAvatarBg", () => {
  it("should return purple background for super_admin", () => {
    const result = getRoleAvatarBg("super_admin");
    expect(result).toContain("purple");
  });

  it("should return blue background for branch_admin", () => {
    const result = getRoleAvatarBg("branch_admin");
    expect(result).toContain("blue");
  });

  it("should return brand color background for staff", () => {
    const result = getRoleAvatarBg("staff");
    expect(result).toContain("273492");
  });
});

describe("getRoleIconColor", () => {
  it("should return purple color for super_admin", () => {
    const result = getRoleIconColor("super_admin");
    expect(result).toContain("purple");
  });

  it("should return blue color for branch_admin", () => {
    const result = getRoleIconColor("branch_admin");
    expect(result).toContain("blue");
  });

  it("should return brand color for staff", () => {
    const result = getRoleIconColor("staff");
    expect(result).toContain("273492");
  });
});

describe("canEditStaff", () => {
  const superAdmin: User = {
    id: "super-admin-1",
    username: "superadmin",
    role: "super_admin",
    branch_id: null,
    full_name: "Super Admin",
    phone: "+91 1234567890",
  };

  const superAdmin2: User = {
    id: "super-admin-2",
    username: "superadmin2",
    role: "super_admin",
    branch_id: null,
    full_name: "Super Admin 2",
    phone: "+91 1234567890",
  };

  const branchAdmin: User = {
    id: "branch-admin-1",
    username: "branchadmin",
    role: "branch_admin",
    branch_id: "branch-1",
    full_name: "Branch Admin",
    phone: "+91 1234567890",
  };

  const staff1: User = {
    id: "staff-1",
    username: "staff1",
    role: "staff",
    branch_id: "branch-1",
    full_name: "Staff 1",
    phone: "+91 1234567890",
  };

  const staff2: User = {
    id: "staff-2",
    username: "staff2",
    role: "staff",
    branch_id: "branch-2",
    full_name: "Staff 2",
    phone: "+91 1234567890",
  };

  it("should allow super admin to edit own profile (self-edit)", () => {
    expect(canEditStaff(superAdmin, superAdmin)).toBe(true);
  });

  it("should prevent super admin from editing other super admins", () => {
    expect(canEditStaff(superAdmin, superAdmin2)).toBe(false);
  });

  it("should allow super admin to edit staff members", () => {
    expect(canEditStaff(superAdmin, staff1)).toBe(true);
  });

  it("should allow super admin to edit branch admins", () => {
    expect(canEditStaff(superAdmin, branchAdmin)).toBe(true);
  });

  it("should allow branch admin to edit staff from own branch", () => {
    expect(canEditStaff(branchAdmin, staff1)).toBe(true);
  });

  it("should prevent branch admin from editing staff from other branch", () => {
    expect(canEditStaff(branchAdmin, staff2)).toBe(false);
  });

  it("should prevent branch admin from editing super admin", () => {
    expect(canEditStaff(branchAdmin, superAdmin)).toBe(false);
  });

  it("should prevent staff from editing anyone", () => {
    expect(canEditStaff(staff1, staff2)).toBe(false);
    expect(canEditStaff(staff1, branchAdmin)).toBe(false);
    expect(canEditStaff(staff1, superAdmin)).toBe(false);
  });

  it("should return false if current user is null", () => {
    expect(canEditStaff(null, staff1)).toBe(false);
    expect(canEditStaff(undefined, staff1)).toBe(false);
  });
});

describe("canDeleteStaff", () => {
  const superAdmin: User = {
    id: "super-admin-1",
    username: "superadmin",
    role: "super_admin",
    branch_id: null,
    full_name: "Super Admin",
    phone: "+91 1234567890",
  };

  const branchAdmin: User = {
    id: "branch-admin-1",
    username: "branchadmin",
    role: "branch_admin",
    branch_id: "branch-1",
    full_name: "Branch Admin",
    phone: "+91 1234567890",
  };

  const staff: User = {
    id: "staff-1",
    username: "staff1",
    role: "staff",
    branch_id: "branch-1",
    full_name: "Staff 1",
    phone: "+91 1234567890",
  };

  it("should allow super admin to delete staff", () => {
    expect(canDeleteStaff(superAdmin, staff)).toBe(true);
  });

  it("should allow super admin to delete branch admin", () => {
    expect(canDeleteStaff(superAdmin, branchAdmin)).toBe(true);
  });

  it("should prevent deleting super admin", () => {
    expect(canDeleteStaff(superAdmin, superAdmin)).toBe(false);
  });

  it("should prevent branch admin from deleting anyone", () => {
    expect(canDeleteStaff(branchAdmin, staff)).toBe(false);
    expect(canDeleteStaff(branchAdmin, branchAdmin)).toBe(false);
  });

  it("should prevent staff from deleting anyone", () => {
    expect(canDeleteStaff(staff, staff)).toBe(false);
  });

  it("should return false if current user is null", () => {
    expect(canDeleteStaff(null, staff)).toBe(false);
    expect(canDeleteStaff(undefined, staff)).toBe(false);
  });
});

describe("canToggleActive", () => {
  const superAdmin: User = {
    id: "super-admin-1",
    username: "superadmin",
    role: "super_admin",
    branch_id: null,
    full_name: "Super Admin",
    phone: "+91 1234567890",
  };

  const branchAdmin: User = {
    id: "branch-admin-1",
    username: "branchadmin",
    role: "branch_admin",
    branch_id: "branch-1",
    full_name: "Branch Admin",
    phone: "+91 1234567890",
  };

  const staff: User = {
    id: "staff-1",
    username: "staff1",
    role: "staff",
    branch_id: "branch-1",
    full_name: "Staff 1",
    phone: "+91 1234567890",
  };

  it("should allow super admin to toggle staff active status", () => {
    expect(canToggleActive(superAdmin, staff)).toBe(true);
  });

  it("should allow super admin to toggle branch admin active status", () => {
    expect(canToggleActive(superAdmin, branchAdmin)).toBe(true);
  });

  it("should prevent toggling super admin active status", () => {
    expect(canToggleActive(superAdmin, superAdmin)).toBe(false);
  });

  it("should prevent branch admin from toggling anyone", () => {
    expect(canToggleActive(branchAdmin, staff)).toBe(false);
    expect(canToggleActive(branchAdmin, branchAdmin)).toBe(false);
  });

  it("should prevent staff from toggling anyone", () => {
    expect(canToggleActive(staff, staff)).toBe(false);
  });

  it("should return false if current user is null", () => {
    expect(canToggleActive(null, staff)).toBe(false);
    expect(canToggleActive(undefined, staff)).toBe(false);
  });
});

describe("isEditingSelf", () => {
  const user1: User = {
    id: "user-1",
    username: "user1",
    role: "staff",
    branch_id: "branch-1",
    full_name: "User 1",
    phone: "+91 1234567890",
  };

  const user2: User = {
    id: "user-2",
    username: "user2",
    role: "staff",
    branch_id: "branch-1",
    full_name: "User 2",
    phone: "+91 1234567890",
  };

  it("should return true when editing own profile", () => {
    expect(isEditingSelf(user1, user1)).toBe(true);
  });

  it("should return false when editing different user", () => {
    expect(isEditingSelf(user1, user2)).toBe(false);
  });

  it("should return false if current user is null", () => {
    expect(isEditingSelf(null, user1)).toBe(false);
    expect(isEditingSelf(undefined, user1)).toBe(false);
  });
});

