const express = require("express");
const { requireAuth } = require("../middleware/authMiddleware");

const {
    getUserPapers,
    getUserArtifacts
} = require("../services/userService");

const router = express.Router();

// Protect all routes in this file
router.use(requireAuth);

// Retrieve the user's papers uploaded by the current user
router.get("/me/papers", async (req, res, next) => {
    try {
        const papers = await getUserPapers(req.user.user_id);
        res.json({ papers });

    } catch (error) {
        next(error);
    }
});

// Retrieve artifacts uploaded by the current user
router.get("/me/artifacts", async (req, res, next) => {

    try {

        const artifacts = await getUserArtifacts(req.user.user_id);

        res.json({ artifacts });

    } catch (error) {
        next(error);
    }
});


module.exports = router;