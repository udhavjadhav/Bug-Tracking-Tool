import { asyncHandler, q, sendSuccess, uid } from "../../utils/http";
import { reportsService } from "./reports.service";

export const reportsController = {
  overview: asyncHandler(async (req, res) =>
    sendSuccess(res, await reportsService.overview(uid(req), q(req).projectId))),
};
