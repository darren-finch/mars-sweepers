// Entry point. Modules are loaded in this order on purpose: each one only uses modules above it
// while it loads. Later modules are reached at run time through the shared object in core/shared.js.
import './core/util.js';
import './data/index.js';
import './data/content.js';
import './sim/goals.js';
import './sim/state.js';
import './world/terrain.js';
import './world/regions.js';
import './render/renderer.js';
import './render/models.js';
import './render/shop-pictures.js';
import './render/base-camp.js';
import './render/particles.js';
import './ui/sound.js';
import './ui/messages.js';
import './sim/factory.js';
import './sim/robots.js';
import './sim/player.js';
import './world/weather.js';
import './sim/progress.js';
import './ui/shop.js';
import './ui/panels.js';
import './ui/input.js';
import './save/save.js';
import './sim/loop.js';
