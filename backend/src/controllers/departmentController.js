const { sendSuccess } = require("../utils/apiResponse");
const departmentService = require("../services/departmentService");

async function list(req, res) {
  const query = req.validated?.query || req.query;
  const departments = await departmentService.listDepartments({
    organizationId: req.organizationId,
    status: query.status,
    search: query.search,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: { items: departments },
    message: "Departments loaded",
  });
}

async function create(req, res) {
  const department = await departmentService.createDepartment({
    organizationId: req.organizationId,
    name: req.body.name,
  });

  return sendSuccess(res, {
    statusCode: 201,
    data: department,
    message: "Department created successfully",
  });
}

async function update(req, res) {
  const params = req.validated?.params || req.params;
  const department = await departmentService.updateDepartment({
    organizationId: req.organizationId,
    departmentId: params.id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: department,
    message: "Department updated successfully",
  });
}

async function archive(req, res) {
  const params = req.validated?.params || req.params;
  const department = await departmentService.archiveDepartment({
    organizationId: req.organizationId,
    departmentId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: department,
    message: "Department archived successfully",
  });
}

module.exports = {
  list,
  create,
  update,
  archive,
};
