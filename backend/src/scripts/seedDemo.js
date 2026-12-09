const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { connectDB } = require("../config/db");
const User = require("../models/User");
const Organization = require("../models/Organization");
const Membership = require("../models/Membership");
const Department = require("../models/Department");
const Vendor = require("../models/Vendor");
const Contract = require("../models/Contract");
const ContractVersion = require("../models/ContractVersion");
const RenewalRequest = require("../models/RenewalRequest");
const AuditLog = require("../models/AuditLog");
const {
  MS_PER_DAY,
  buildContractSnapshot,
  calculateAnnualizedAmount,
  calculateCancellationDeadline,
  calculateRisk,
} = require("../utils/contractLogic");

dotenv.config();

async function runSeed() {
  await connectDB();

  const existingAdmin = await User.findOne({ email: "demo.admin@northstar.example" });
  if (existingAdmin) {
    console.log("Demo workspace already seeded (demo.admin@northstar.example). Skipping.");
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash("DemoPass123!", 10);

  const [adminUser, financeUser, employeeUser] = await User.create([
    {
      name: "Aarav Mehta",
      email: "demo.admin@northstar.example",
      passwordHash,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      profile: { jobTitle: "IT & Procurement Lead" },
    },
    {
      name: "Priya Nair",
      email: "demo.finance@northstar.example",
      passwordHash,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      profile: { jobTitle: "Finance Controller" },
    },
    {
      name: "Rohan Verma",
      email: "demo.employee@northstar.example",
      passwordHash,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      profile: { jobTitle: "Engineering Manager" },
    },
  ]);

  const org = await Organization.create({
    name: "Northstar Demo Corp",
    industry: "B2B Software",
    size: "51-200",
    currency: "USD",
    timezone: "UTC",
    onboardingCompleted: true,
  });

  const [engDept, designDept, finDept] = await Department.create([
    { organizationId: org._id, name: "Engineering", normalizedName: "engineering" },
    { organizationId: org._id, name: "Design", normalizedName: "design" },
    { organizationId: org._id, name: "Finance", normalizedName: "finance" },
  ]);

  await Membership.create([
    { organizationId: org._id, userId: adminUser._id, role: "Admin", departmentId: finDept._id },
    { organizationId: org._id, userId: financeUser._id, role: "Finance", departmentId: finDept._id },
    { organizationId: org._id, userId: employeeUser._id, role: "Employee", departmentId: engDept._id },
  ]);

  const [cloudVendor, collabVendor, designVendor] = await Vendor.create([
    {
      organizationId: org._id,
      name: "Nimbus Cloud Services",
      normalizedName: "nimbus cloud services",
      category: "Cloud & Infrastructure",
      website: "https://nimbus-cloud.example",
      contact: { name: "Sarah Chen", email: "sarah@nimbus-cloud.example", phone: "+1 555-0140" },
      createdBy: adminUser._id,
    },
    {
      organizationId: org._id,
      name: "PulseChat Workspace",
      normalizedName: "pulsechat workspace",
      category: "SaaS & Productivity",
      website: "https://pulsechat.example",
      contact: { name: "Liam Grant", email: "liam@pulsechat.example" },
      createdBy: adminUser._id,
    },
    {
      organizationId: org._id,
      name: "VectorCraft Studio",
      normalizedName: "vectorcraft studio",
      category: "SaaS & Productivity",
      website: "https://vectorcraft.example",
      createdBy: adminUser._id,
    },
  ]);

  const now = new Date();
  const daysFromNow = (d) => new Date(now.getTime() + d * MS_PER_DAY);

  const seedContracts = [
    {
      title: "Nimbus Production Infrastructure",
      vendorId: cloudVendor._id,
      departmentId: engDept._id,
      ownerId: employeeUser._id,
      category: "Cloud & Infrastructure",
      amount: 120000, // $1,200.00 / mo
      billingFrequency: "monthly",
      startDate: daysFromNow(-340),
      renewalDate: daysFromNow(22),
      noticeDays: 15,
      autoRenew: true,
      status: "active",
    },
    {
      title: "PulseChat Enterprise Messaging",
      vendorId: collabVendor._id,
      departmentId: engDept._id,
      ownerId: adminUser._id,
      category: "SaaS & Productivity",
      amount: 960000, // $9,600.00 / yr
      billingFrequency: "yearly",
      startDate: daysFromNow(-300),
      renewalDate: daysFromNow(65),
      noticeDays: 30,
      autoRenew: true,
      status: "active",
    },
    {
      title: "VectorCraft Organization Seats",
      vendorId: designVendor._id,
      departmentId: designDept._id,
      ownerId: null,
      category: "SaaS & Productivity",
      amount: 45000, // $450.00 / qtr
      billingFrequency: "quarterly",
      startDate: daysFromNow(-75),
      renewalDate: daysFromNow(14),
      noticeDays: 20,
      autoRenew: true,
      status: "pending_renewal",
    },
  ];

  const createdContracts = [];
  for (const item of seedContracts) {
    const annualizedAmount = calculateAnnualizedAmount(item.amount, item.billingFrequency);
    const cancellationDeadline = calculateCancellationDeadline(item.renewalDate, item.noticeDays);
    const risk = calculateRisk({
      status: item.status,
      renewalDate: item.renewalDate,
      cancellationDeadline,
      ownerId: item.ownerId,
      hasDocument: false,
      autoRenew: item.autoRenew,
      amount: item.amount,
    });

    const c = await Contract.create({
      organizationId: org._id,
      ...item,
      currency: "USD",
      annualizedAmount,
      cancellationDeadline,
      ...risk,
      createdBy: adminUser._id,
      updatedBy: adminUser._id,
    });
    createdContracts.push(c);

    await ContractVersion.create({
      organizationId: org._id,
      contractId: c._id,
      version: 1,
      snapshot: buildContractSnapshot(c),
      changedBy: adminUser._id,
      reason: "Initial seeded contract",
    });

    await AuditLog.create({
      organizationId: org._id,
      actorId: adminUser._id,
      action: "contract.created",
      entityType: "contract",
      entityId: c._id,
      after: buildContractSnapshot(c),
    });
  }

  // Pending renewal request on VectorCraft
  const third = createdContracts[2];
  await RenewalRequest.create({
    organizationId: org._id,
    contractId: third._id,
    requestedBy: employeeUser._id,
    decision: "renew",
    originalAmount: third.amount,
    originalCurrency: "USD",
    originalBillingFrequency: third.billingFrequency,
    originalRenewalDate: third.renewalDate,
    proposedAmount: 52000,
    proposedTermMonths: 12,
    proposedBillingFrequency: "quarterly",
    reason: "Adding 3 new product designers for Q1",
    status: "pending",
  });

  console.log("Seeded Northstar Demo Corp successfully!");
  console.log("Demo Admin:    demo.admin@northstar.example / DemoPass123!");
  console.log("Demo Finance:  demo.finance@northstar.example / DemoPass123!");
  console.log("Demo Employee: demo.employee@northstar.example / DemoPass123!");

  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
