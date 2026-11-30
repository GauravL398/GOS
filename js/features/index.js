// The list of screens shown in the navigation bar, in order.
// To add a feature: create js/features/<name>.js exporting { id, label, render, actions, inputs, changes, forms }
// and add it to this list. (Also add the file to the precache list in sw.js.)
import status from './status.js';
import quests from './quests.js';
import projects from './projects.js';
import time from './time.js';
import dungeons from './dungeons.js';
import challenges from './challenges.js';
import notes from './notes.js';
import titles from './titles.js';
import settings from './settings.js';

export default [status, quests, projects, time, dungeons, challenges, notes, titles, settings];
