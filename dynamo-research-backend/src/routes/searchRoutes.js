const express = require("express");

const {
    searchAuthors,
    searchPapers,
    searchUsers,
    searchAll
} = require("../services/searchService");

const router = express.Router();

router.get("/", async (req, res, next) => {
    try {
        const { q, type = "all" } = req.query;

        if (
            typeof q !== "string" ||
            !q.trim() ||
            q.length > 250
        ) {
            return res.status(400).json({
                error: "A valid search term is required"
            });
        }

        switch (type) {
            case "authors":
                return res.json({
                    authors: await searchAuthors(q)
                });

            case "papers":
                return res.json({
                    papers: await searchPapers(q)
                });

            case "users":
                return res.json({
                    users: await searchUsers(q)
                });

            case "all":
                return res.json(await searchAll(q));

            default:
                return res.status(400).json({
                    error: "Invalid search type"
                });
        }

    } catch (error) {
        next(error);
    }
});

module.exports = router;