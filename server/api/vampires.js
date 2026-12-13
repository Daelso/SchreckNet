const express = require("express");
let router = express.Router();
const Vampires = require("../models/vampires");
const lib = require("../lib");
const CharFolders = require("../models/char_folder/CharFolders");
const CharsInFolders = require("../models/char_folder/CharsInFolders");

//Route is base/vampires/
router.route("/new").post(lib.postLimiter, async (req, res) => {
  try {
    let currentUser;
    try {
      currentUser = (await lib.getCurrentUser(req, res))?.id ?? null;
    } catch (err) {
      console.log(err);
      return res.status(500).send("Internal Server Error");
    }
    const newKindred = await Vampires.create({
      charName: req.body.name,
      alt_bane: req.body.altBane,
      alt_ancilla: req.body.altAncilla,
      image_link: lib.sanitizeImageLink(req.body.imgLink),
      clan: req.body.clan,
      concept: req.body.concept,
      ambition: req.body.ambition,
      desire: req.body.desire,
      archetype: req.body.archetype,
      sect: req.body.sect,
      chronicle: req.body.chronicle,
      sireName: req.body.sireName,
      convictions: req.body.convictions,
      touchstones: req.body.touchstones,
      attributes: req.body.attributes,
      skills: req.body.skills,
      age: req.body.age,
      generation: req.body.generation,
      predator_type: req.body.predatorType,
      cult: req.body.cult,
      health: req.body.health,
      willpower: req.body.willpower,
      remaining_specialties: req.body.remainingSpecialties,
      potency: req.body.potency,
      max_potency: req.body.maxPotency,
      disciplines: req.body.disciplines,
      discipline_skills: req.body.disciplineSkills,
      xp: req.body.xp,
      xp_log: Array.isArray(req.body.xp_log)
        ? req.body.xp_log.slice(0, 1000)
        : [],
      specialties: req.body.specialties,
      advantages: req.body.advantages,
      advantages_remaining: req.body.advantages_remaining,
      flaws_remaining: req.body.flaws_remaining,
      humanity: req.body.humanity,
      created_by: currentUser,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dark_discipline: req.body.dark_discipline,
    });

    return res.status(200).json(newKindred.id);
  } catch (err) {
    return res.status(403).send("Forbidden");
  }
});

router.route("/vampire/:id").get(async (req, res) => {
  try {
    const kindred = await Vampires.findByPk(req.params.id);
    if (!kindred) return res.status(404).send("Not found");
    return res.send(kindred.dataValues);
  } catch (err) {
    console.log(err);
    return res.status(500).send("Server error");
  }
});

router.route("/myVampire/:id").get(async (req, res) => {
  try {
    const owner = req.params.id;
    const vampires = await Vampires.findAll({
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

    const result = vampires.map((v) => ({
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
    const kindred = await Vampires.findAll({
      limit: 3,
      order: [["createdAt", "DESC"]],
    });
    return res.send(kindred);
  } catch (err) {
    console.log(err);
    return res.status(404).send("Not found");
  }
});

router.route("/vampire/edit/:id").put(lib.postLimiter, async (req, res) => {
  try {
    let currentUser;
    try {
      currentUser = await lib.getCurrentUser(req, res);
    } catch (err) {
      console.log(err);
      return res.status(500).send("Internal Server Error");
    }

    const kindred = await Vampires.findByPk(req.params.id);

    if (!currentUser || currentUser.id !== kindred.created_by) {
      return res.status(403).send("Access Denied");
    }

    await kindred.update({
      charName: req.body.name,
      alt_bane: req.body.altBane,
      alt_ancilla: req.body.altAncilla,
      image_link: lib.sanitizeImageLink(req.body.imgLink),
      clan: req.body.clan,
      concept: req.body.concept,
      ambition: req.body.ambition,
      desire: req.body.desire,
      archetype: req.body.archetype,
      sect: req.body.sect,
      chronicle: req.body.chronicle,
      sireName: req.body.sireName,
      convictions: req.body.convictions,
      touchstones: req.body.touchstones,
      attributes: req.body.attributes,
      skills: req.body.skills,
      age: req.body.age,
      generation: req.body.generation,
      predator_type: req.body.predatorType,
      cult: req.body.cult,
      health: req.body.health,
      willpower: req.body.willpower,
      remaining_specialties: req.body.remainingSpecialties,
      potency: req.body.potency,
      max_potency: req.body.maxPotency,
      disciplines: req.body.disciplines,
      discipline_skills: req.body.disciplineSkills,
      xp: req.body.xp,
      xp_log: Array.isArray(req.body.xp_log)
        ? req.body.xp_log.slice(0, 1000)
        : [],
      specialties: req.body.specialties,
      advantages: req.body.advantages,
      advantages_remaining: req.body.advantages_remaining,
      flaws_remaining: req.body.flaws_remaining,
      humanity: req.body.humanity,
      created_by: kindred.created_by,
      createdAt: kindred.createdAt,
      updatedAt: Date.now(),
      dark_discipline: req.body.dark_discipline,
    });

    return res.status(200).send("Kindred updated!");
  } catch (err) {
    console.log(err);
    return res.status(404).send("Not found");
  }
});

router.route("/delete/:id").delete(lib.postLimiter, async (req, res) => {
  try {
    let currentUser;
    try {
      currentUser = await lib.getCurrentUser(req, res);
    } catch (err) {
      console.log(err);
      return res.status(500).send("Internal Server Error");
    }

    const kindred = await Vampires.findByPk(req.params.id);

    if (!currentUser || currentUser.id !== kindred.created_by) {
      return res.status(403).send("Access Denied");
    }
    await kindred.destroy();
    return res.status(200).send("Deletion successful");
  } catch (err) {
    console.log(err);
    return res.status(404).send("Not found");
  }
});

module.exports = router; //Exports our routes
