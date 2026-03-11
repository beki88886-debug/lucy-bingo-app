import { Router, type IRouter } from "express";
import healthRouter from "./health";
import userRouter from "./user";
import gameRouter from "./game";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(userRouter);
router.use(gameRouter);
router.use(adminRouter);

export default router;
