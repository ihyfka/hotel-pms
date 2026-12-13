import { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";
import { AppError } from "../shared/errors/AppError.js";
import { ErrorCodes } from "../shared/errors/errorCodes.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolves tenant hotelId for every request.
 * Authenticated routes use req.user.hotelId; public routes are fixed to
 * DEFAULT_HOTEL_ID and reject a conflicting x-hotel-id.
 */
export function resolveHotelContext(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (req.user?.hotelId) {
    req.hotelId = req.user.hotelId;
    return next();
  }

  const headerHotelId = req.headers["x-hotel-id"];
  if (typeof headerHotelId === "string" && headerHotelId.trim() !== "") {
    if (!UUID_REGEX.test(headerHotelId.trim())) {
      return next(
        AppError.badRequest(
          "Invalid x-hotel-id header format",
          ErrorCodes.BAD_REQUEST,
        ),
      );
    }
    if (
      headerHotelId.trim().toLowerCase() !== env.DEFAULT_HOTEL_ID.toLowerCase()
    ) {
      return next(
        AppError.badRequest(
          "x-hotel-id does not match the configured hotel",
          ErrorCodes.BAD_REQUEST,
        ),
      );
    }
  }

  req.hotelId = env.DEFAULT_HOTEL_ID;
  return next();
}
