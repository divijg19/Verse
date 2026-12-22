import { initReading } from "./reading";
import { home } from "./home";
import { initArchive } from "./archive";
import { initStudio, initWork } from "./share_studio";

initReading();
const cover = document.querySelector<HTMLElement>("[data-activities]");
if (cover) home(cover);
initArchive();
const studio = document.querySelector<HTMLElement>("[data-share-studio]");
if (studio) initStudio(studio);
else initWork();
