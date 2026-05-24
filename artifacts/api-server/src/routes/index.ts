import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import walletRouter from "./wallet";
import roomsRouter from "./rooms";
import gameRouter from "./game";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(walletRouter);
router.use(roomsRouter);
router.use(gameRouter);
router.use(adminRouter);

export default router;
