const express = require("express");
let router = express.Router();

const Hunters = require("../models/Hunters");
const lib = require("../lib");
const CharFolders = require("../models/char_folder/CharFolders");
const CharsInFolders = require("../models/char_folder/CharsInFolders");

//Route is base/hunters/
router.route("/new").post(lib.postLimiter, async (req, res) => {
  try {
    let currentUser;
    try {
      currentUser = (await lib.getCurrentUser(req, res))?.id ?? null;
    } catch (err) {
      console.log(err);
      return res.status(500).send("Internal Server Error");
    }
    const newHunter = await Hunters.create({
      charName: req.body.name,
      cell: req.body.cell,
      concept: req.body.concept,
      ambition: req.body.ambition,
      desire: req.body.desire,
      creed: req.body.creed,
      drive: req.body.drive,
      redemption: req.body.redemption,
      chronicle: req.body.chronicle,
      touchstones: req.body.touchstones,
      attributes: req.body.attributes,
      skills: req.body.skills,
      health: req.body.health,
      willpower: req.body.willpower,
      remaining_specialties: req.body.remainingSpecialties,
      edges: req.body.edgeArr,
      xp: req.body.xp,
      xp_log: Array.isArray(req.body.xp_log)
        ? req.body.xp_log.slice(0, 1000)
        : [],
      spentXp: req.body.spentXp,
      specialties: req.body.specialties,
      advantages: req.body.advantages,
      image_link: lib.sanitizeImageLink(req.body.imgLink),
      advantages_remaining: req.body.advantages_remaining,
      flaws_remaining: req.body.flaws_remaining,
      created_by: currentUser,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      organization: req.body.organization,
    });

    return res.status(200).json(newHunter.id);
  } catch (err) {
    console.log(err);
    return res.status(403).send("Forbidden");
  }
});

router.route("/hunter/:id").get(async (req, res) => {
  try {
    const hunter = await Hunters.findByPk(req.params.id);
    if (!hunter) return res.status(404).send("Not found");
    return res.send(hunter.dataValues);
  } catch (err) {
    console.log(err);
    return res.status(500).send("Server error");
  }
});

router.route("/myHunter/:id").get(async (req, res) => {
  try {
    const owner = req.params.id;
    const hunters = await Hunters.findAll({
      where: { created_by: owner },
      raw: true,
    });

    const folderLinks = await CharsInFolders.findAll({
      include: [
        {
          model: CharFolders,
          where: { owner },
          attributes: ["folder_id", "folder_name"],
          required: false,
        },
      ],
      raw: true,
    });

    // merge in JS
    const foldersByChar = {};
    for (const row of folderLinks) {
      if (!row.char_id) continue;
      foldersByChar[row.char_id] ??= [];
      foldersByChar[row.char_id].push({
        folder_id: row["char_folder.folder_id"],
        folder_name: row["char_folder.folder_name"],
      });
    }

    const result = hunters.map((v) => ({
      ...v,
      folders: foldersByChar[v.id] || [],
    }));

    return res.json(result);
  } catch (err) {
    console.log(err);
    return res.status(404).send("Not found");
  }
});

router.route("/card").get(async (req, res) => {
  try {
    const hunter = await Hunters.findAll({
      limit: 3,
      order: [["createdAt", "DESC"]],
    });
    return res.send(hunter);
  } catch (err) {
    console.log(err);
    return res.status(404).send("Not found");
  }
});

router.route("/hunter/edit/:id").put(lib.postLimiter, async (req, res) => {
  try {
    let currentUser;
    try {
      currentUser = await lib.getCurrentUser(req, res);
    } catch (err) {
      console.log(err);
      return res.status(500).send("Internal Server Error");
    }

    const hunter = await Hunters.findByPk(req.params.id);

    if (!currentUser || currentUser.id !== hunter.created_by) {
      return res.status(403).send("Access Denied");
    }

    await hunter.update({
      charName: req.body.name,
      cell: req.body.cell,
      concept: req.body.concept,
      ambition: req.body.ambition,
      desire: req.body.desire,
      creed: req.body.creed,
      drive: req.body.drive,
      redemption: req.body.redemption,
      chronicle: req.body.chronicle,
      touchstones: req.body.touchstones,
      attributes: req.body.attributes,
      skills: req.body.skills,
      health: req.body.health,
      willpower: req.body.willpower,
      image_link: lib.sanitizeImageLink(req.body.imgLink),
      remaining_specialties: req.body.remainingSpecialties,
      edges: req.body.edgeArr,
      xp: req.body.xp,
      xp_log: Array.isArray(req.body.xp_log)
        ? req.body.xp_log.slice(0, 1000)
        : [],
      spentXp: req.body.spentXp,
      specialties: req.body.specialties,
      advantages: req.body.advantages,
      advantages_remaining: req.body.advantages_remaining,
      flaws_remaining: req.body.flaws_remaining,
      updatedAt: Date.now(),
      organization: req.body.organization,
    });

    return res.status(200).send("Hunter updated!");
  } catch (err) {
    console.log(err);
    return res.status(404).send("Not found");
  }
});

router.route("/delete/:id").delete(lib.limiter, async (req, res) => {
  try {
    let currentUser;
    try {
      currentUser = await lib.getCurrentUser(req, res);
    } catch (err) {
      console.log(err);
      return res.status(500).send("Internal Server Error");
    }

    const hunter = await Hunters.findByPk(req.params.id);

    if (!currentUser || currentUser.id !== hunter.created_by) {
      return res.status(403).send("Access Denied");
    }
    await hunter.destroy();
    return res.status(200).send("Deletion successful");
  } catch (err) {
    console.log(err);
    return res.status(404).send("Not found");
  }
});

module.exports = router; //Exports our routes
