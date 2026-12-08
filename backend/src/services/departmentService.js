const Department = require("../models/Department");
const AppError = require("../utils/AppError");
const { escapeRegex } = require("../utils/queryUtils");

function formatDepartment(dept) {
  return {
    id: dept._id,
    organizationId: dept.organizationId,
    name: dept.name,
    status: dept.status,
    createdAt: dept.createdAt,
    updatedAt: dept.updatedAt,
  };
}

async function listDepartments({ organizationId, status = "active", search = "" }) {
  const filter = { organizationId };
  if (status !== "all") {
    filter.status = status;
  }
  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: "i" };
  }

  const items = await Department.find(filter).sort({ status: 1, name: 1 });
  return items.map(formatDepartment);
}

async function createDepartment({ organizationId, name }) {
  const normalizedName = name.trim().toLowerCase();
  const existing = await Department.findOne({ organizationId, normalizedName });
  if (existing) {
    throw new AppError("A department with this name already exists in your workspace", 409);
  }

  const dept = await Department.create({
    organizationId,
    name: name.trim(),
    normalizedName,
  });

  return formatDepartment(dept);
}

async function updateDepartment({ organizationId, departmentId, payload }) {
  const dept = await Department.findOne({ _id: departmentId, organizationId });
  if (!dept) {
    throw new AppError("Department not found", 404);
  }

  if (payload.name !== undefined) {
    const normalizedName = payload.name.trim().toLowerCase();
    const duplicate = await Department.findOne({
      organizationId,
      normalizedName,
      _id: { $ne: dept._id },
    });
    if (duplicate) {
      throw new AppError("Another department with this name already exists", 409);
    }
    dept.name = payload.name.trim();
    dept.normalizedName = normalizedName;
  }

  if (payload.status !== undefined) {
    dept.status = payload.status;
  }

  await dept.save();
  return formatDepartment(dept);
}

async function archiveDepartment({ organizationId, departmentId }) {
  const dept = await Department.findOne({ _id: departmentId, organizationId });
  if (!dept) {
    throw new AppError("Department not found", 404);
  }

  dept.status = "archived";
  await dept.save();
  return formatDepartment(dept);
}

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  archiveDepartment,
};
