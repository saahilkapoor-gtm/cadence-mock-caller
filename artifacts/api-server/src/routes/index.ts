import { Router, type IRouter } from "express";
import healthRouter from "./health";
import scenariosRouter from "./scenarios";
import callsRouter from "./calls";
import usersRouter from "./users";
import companiesRouter from "./companies";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/scenarios", scenariosRouter);
router.use("/calls", callsRouter);
router.use("/users", usersRouter);
router.use("/companies", companiesRouter);

export default router;
