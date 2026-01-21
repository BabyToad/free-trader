#!/usr/bin/env node
/**
 * Free Trader CLI
 *
 * Command-line interface for playing Free Trader.
 * Supports both interactive REPL and single-command modes.
 */

import { Command } from 'commander';
import * as readline from 'readline';
import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import { Game, type Command as GameCommand, type Ship, type Location } from '@free-trader/core';

const SAVE_DIR = path.join(process.env.HOME || process.env.USERPROFILE || '.', '.free-trader');

// ============================================================================
// CLI SETUP
// ============================================================================

const program = new Command();

program
  .name('freetrader')
  .description('Free Trader - A space trading game in the Golden Triangle')
  .version('0.1.0');

// New game command
program
  .command('new')
  .description('Start a new game')
  .option('-s, --seed <number>', 'Random seed for reproducibility')
  .option('-n, --name <name>', 'Name your trading company')
  .action((options) => {
    const seed = options.seed ? parseInt(options.seed) : undefined;
    const game = new Game(seed);
    console.log(chalk.green('New game started!'));
    console.log(chalk.gray(`Seed: ${game.getState().seed}`));
    startRepl(game);
  });

// Play command (load or new)
program
  .command('play')
  .description('Start playing (loads last save or new game)')
  .option('-l, --load <slot>', 'Load from specific save slot')
  .action((options) => {
    let game: Game;

    if (options.load) {
      const loaded = loadGame(options.load);
      if (!loaded) {
        console.log(chalk.red(`No save found in slot: ${options.load}`));
        process.exit(1);
      }
      game = loaded;
      console.log(chalk.green(`Loaded game from slot: ${options.load}`));
    } else {
      // Try to load autosave, otherwise new game
      const autosave = loadGame('auto');
      if (autosave) {
        game = autosave;
        console.log(chalk.green('Loaded autosave.'));
      } else {
        game = new Game();
        console.log(chalk.green('Starting new game.'));
      }
    }

    startRepl(game);
  });

// Single command mode
program
  .command('cmd <command>')
  .description('Execute a single command and exit')
  .option('-l, --load <slot>', 'Load from save slot first', 'auto')
  .option('-s, --save', 'Save after executing command')
  .action((commandStr, options) => {
    const game = loadGame(options.load);
    if (!game) {
      console.log(chalk.red('No save found. Use "freetrader new" first.'));
      process.exit(1);
    }

    const result = executeTextCommand(game, commandStr);
    console.log(result.message);

    if (options.save) {
      saveGame(game, options.load);
    }
  });

// Query state mode
program
  .command('query <path>')
  .description('Query game state')
  .option('-l, --load <slot>', 'Load from save slot', 'auto')
  .action((queryPath, options) => {
    const game = loadGame(options.load);
    if (!game) {
      console.log(chalk.red('No save found.'));
      process.exit(1);
    }

    const state = game.getState();
    const result = queryState(state, queryPath);
    console.log(JSON.stringify(result, null, 2));
  });

// State dump
program
  .command('state')
  .description('Dump full game state as JSON')
  .option('-l, --load <slot>', 'Load from save slot', 'auto')
  .action((options) => {
    const game = loadGame(options.load);
    if (!game) {
      console.log(chalk.red('No save found.'));
      process.exit(1);
    }
    console.log(game.serialize());
  });

program.parse();

// ============================================================================
// REPL
// ============================================================================

function startRepl(game: Game): void {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log();
  printBanner();
  console.log();
  printStatus(game);
  console.log();
  console.log(chalk.gray('Type "help" for commands, "quit" to exit.'));
  console.log();

  const prompt = () => {
    const time = game.getFormattedTime();
    const credits = game.getPlayer().credits;
    rl.question(chalk.cyan(`[${time}] ${credits} CGC > `), (input) => {
      const trimmed = input.trim().toLowerCase();

      if (trimmed === 'quit' || trimmed === 'exit' || trimmed === 'q') {
        console.log(chalk.yellow('Saving and exiting...'));
        saveGame(game, 'auto');
        rl.close();
        return;
      }

      if (trimmed === '') {
        prompt();
        return;
      }

      handleReplCommand(game, trimmed);
      prompt();
    });
  };

  prompt();
}

function handleReplCommand(game: Game, input: string): void {
  const [cmd, ...args] = input.split(/\s+/);

  switch (cmd) {
    case 'help':
    case 'h':
    case '?':
      printHelp();
      break;

    case 'status':
    case 'st':
      printStatus(game);
      break;

    case 'ship':
      printShip(game);
      break;

    case 'cargo':
      printCargo(game);
      break;

    case 'crew':
      printCrew(game);
      break;

    case 'market':
    case 'm':
      printMarket(game);
      break;

    case 'location':
    case 'loc':
      printLocation(game);
      break;

    case 'routes':
    case 'r':
      printRoutes(game);
      break;

    case 'log':
      printLog(game, parseInt(args[0]) || 10);
      break;

    case 'ships':
      printShipClasses(game);
      break;

    case 'save':
      saveGame(game, args[0] || 'auto');
      console.log(chalk.green(`Saved to slot: ${args[0] || 'auto'}`));
      break;

    case 'load':
      const loaded = loadGame(args[0] || 'auto');
      if (loaded) {
        Object.assign(game, loaded);
        console.log(chalk.green('Game loaded.'));
      } else {
        console.log(chalk.red('No save found.'));
      }
      break;

    default:
      // Try to execute as game command
      const result = executeTextCommand(game, input);
      if (result.success) {
        console.log(chalk.green(result.message));
      } else {
        console.log(chalk.red(result.message));
      }
  }
}

// ============================================================================
// COMMAND PARSING
// ============================================================================

function executeTextCommand(game: Game, input: string): { success: boolean; message: string } {
  const [cmd, ...args] = input.split(/\s+/);

  let gameCmd: GameCommand | null = null;

  switch (cmd) {
    case 'buy':
      if (args.length < 2) {
        return { success: false, message: 'Usage: buy <commodity> <quantity>' };
      }
      gameCmd = { type: 'buy', commodity: args[0], quantity: parseInt(args[1]) };
      break;

    case 'sell':
      if (args.length < 2) {
        return { success: false, message: 'Usage: sell <commodity> <quantity>' };
      }
      gameCmd = { type: 'sell', commodity: args[0], quantity: parseInt(args[1]) };
      break;

    case 'travel':
    case 'goto':
    case 'go':
      if (args.length < 1) {
        return { success: false, message: 'Usage: travel <destination>' };
      }
      gameCmd = { type: 'travel', destination: args[0] };
      break;

    case 'dock':
      gameCmd = { type: 'dock' };
      break;

    case 'undock':
      gameCmd = { type: 'undock' };
      break;

    case 'refuel':
      const amount = args[0] ? parseInt(args[0]) : 999;
      gameCmd = { type: 'refuel', amount };
      break;

    case 'repair':
      gameCmd = { type: 'repair' };
      break;

    case 'hire':
      if (args.length < 1) {
        return { success: false, message: 'Usage: hire <role> [name]' };
      }
      gameCmd = { type: 'hire', role: args[0] as any, name: args.slice(1).join(' ') || undefined };
      break;

    case 'fire':
      if (args.length < 1) {
        return { success: false, message: 'Usage: fire <crew_id>' };
      }
      gameCmd = { type: 'fire', crewId: args[0] };
      break;

    case 'buyship':
    case 'buy_ship':
      if (args.length < 1) {
        return { success: false, message: 'Usage: buyship <class_id> [name]' };
      }
      gameCmd = { type: 'buy_ship', classId: args[0], name: args.slice(1).join(' ') || 'My Ship' };
      break;

    case 'wait':
      const hours = parseInt(args[0]) || 24;
      gameCmd = { type: 'wait', hours };
      break;

    case 'pause':
      gameCmd = { type: 'pause' };
      break;

    case 'resume':
      gameCmd = { type: 'resume' };
      break;

    // === FLEET/COMPANY COMMANDS ===
    case 'establish_hq':
    case 'hq':
      gameCmd = { type: 'establish_hq' };
      break;

    case 'upgrade_hq':
      gameCmd = { type: 'upgrade_hq' };
      break;

    case 'fleet_status':
    case 'fleet':
      gameCmd = { type: 'fleet_status' };
      break;

    case 'collect_deposits':
    case 'collect':
      gameCmd = { type: 'collect_deposits' };
      break;

    case 'switch_ship':
    case 'switch':
      if (args.length < 1) {
        return { success: false, message: 'Usage: switch_ship <ship_id>' };
      }
      gameCmd = { type: 'switch_ship', shipId: args[0] };
      break;

    case 'buy_fleet_ship':
    case 'buyfleet':
      if (args.length < 1) {
        return { success: false, message: 'Usage: buyfleet <class_id> [name]' };
      }
      gameCmd = { type: 'buy_fleet_ship', classId: args[0], name: args.slice(1).join(' ') || undefined };
      break;

    case 'sell_fleet_ship':
    case 'sellfleet':
      if (args.length < 1) {
        return { success: false, message: 'Usage: sellfleet <ship_id>' };
      }
      gameCmd = { type: 'sell_fleet_ship', shipId: args[0] };
      break;

    case 'assign_captain':
      if (args.length < 2) {
        return { success: false, message: 'Usage: assign_captain <crew_id> <ship_id>' };
      }
      gameCmd = { type: 'assign_captain', crewId: args[0], shipId: args[1] };
      break;

    case 'unassign_captain':
      if (args.length < 1) {
        return { success: false, message: 'Usage: unassign_captain <ship_id>' };
      }
      gameCmd = { type: 'unassign_captain', shipId: args[0] };
      break;

    // === TRADE ROUTE COMMANDS ===
    case 'create_route':
      if (args.length < 1) {
        return { success: false, message: 'Usage: create_route <name>' };
      }
      gameCmd = { type: 'create_route', name: args.join(' ') };
      break;

    case 'add_stop':
      if (args.length < 3) {
        return { success: false, message: 'Usage: add_stop <route_id> <location_id> <buy|sell|both> [commodities...]' };
      }
      gameCmd = {
        type: 'add_stop',
        routeId: args[0],
        locationId: args[1],
        action: args[2] as 'buy' | 'sell' | 'both',
        commodities: args.slice(3),
      };
      break;

    case 'assign_route':
      if (args.length < 2) {
        return { success: false, message: 'Usage: assign_route <route_id> <ship_id>' };
      }
      gameCmd = { type: 'assign_route', routeId: args[0], shipId: args[1] };
      break;

    case 'clear_route':
      if (args.length < 1) {
        return { success: false, message: 'Usage: clear_route <ship_id>' };
      }
      gameCmd = { type: 'clear_route', shipId: args[0] };
      break;

    case 'list_routes':
      gameCmd = { type: 'list_routes' };
      break;

    case 'route_status':
      if (args.length < 1) {
        return { success: false, message: 'Usage: route_status <route_id>' };
      }
      gameCmd = { type: 'route_status', routeId: args[0] };
      break;

    // === FINANCE COMMANDS ===
    case 'credit':
    case 'credit_report':
      gameCmd = { type: 'credit_report' };
      break;

    case 'lenders':
    case 'list_lenders':
      gameCmd = { type: 'list_lenders' };
      break;

    case 'loans':
    case 'list_loans':
      gameCmd = { type: 'list_loans' };
      break;

    case 'apply_loan':
    case 'loan':
      if (args.length < 4) {
        return { success: false, message: 'Usage: loan <lender_id> <product_id> <amount> <term_days>\nExample: loan counters_guild credit_builder 1500 45' };
      }
      gameCmd = {
        type: 'apply_loan',
        lenderId: args[0],
        productId: args[1],
        amount: parseInt(args[2]),
        termDays: parseInt(args[3]),
      };
      break;

    case 'pay_loan':
    case 'pay':
      if (args.length < 1) {
        return { success: false, message: 'Usage: pay <loan_id> [amount]\nIf no amount specified, pays the weekly payment.' };
      }
      gameCmd = {
        type: 'pay_loan',
        loanId: args[0],
        amount: args[1] ? parseInt(args[1]) : undefined,
      };
      break;

    case 'payoff_loan':
    case 'payoff':
      if (args.length < 1) {
        return { success: false, message: 'Usage: payoff <loan_id>' };
      }
      gameCmd = { type: 'payoff_loan', loanId: args[0] };
      break;

    default:
      return { success: false, message: `Unknown command: ${cmd}. Type "help" for commands.` };
  }

  if (gameCmd) {
    return game.executeCommand(gameCmd);
  }

  return { success: false, message: 'Failed to parse command.' };
}

// ============================================================================
// DISPLAY FUNCTIONS
// ============================================================================

function printBanner(): void {
  console.log(chalk.yellow.bold(`
╔═══════════════════════════════════════════════════════════╗
║                      FREE TRADER                          ║
║           The Golden Triangle Trading Company             ║
╚═══════════════════════════════════════════════════════════╝`));
}

function printHelp(): void {
  console.log(`
${chalk.bold('INFORMATION')}
  status, st     Show current status
  ship           Show ship details
  cargo          Show cargo hold
  crew           Show crew roster
  market, m      Show market prices
  location, loc  Show current location
  routes, r      Show available routes
  ships          Show purchasable ships
  log [n]        Show last n log entries

${chalk.bold('TRADING')}
  buy <item> <qty>     Buy commodities
  sell <item> <qty>    Sell commodities

${chalk.bold('NAVIGATION')}
  travel <dest>  Travel to destination
  dock           Dock at current location
  undock         Undock from station
  refuel [amt]   Refuel ship
  repair         Repair ship damage

${chalk.bold('CREW')}
  hire <role>    Hire crew member
  fire <id>      Fire crew member

${chalk.bold('SHIP')}
  buyship <class> [name]   Purchase a ship

${chalk.bold('TIME')}
  wait [hours]   Wait (advance time)

${chalk.bold('COMPANY/FLEET')}
  hq                       Establish headquarters (5000 CGC)
  upgrade_hq               Upgrade HQ to next level
  fleet                    Show fleet status
  collect                  Collect fleet deposits at HQ
  switch <ship_id>         Switch to control another ship

${chalk.bold('FLEET SHIPS')}
  buyfleet <class> [name]  Buy fleet ship (requires HQ)
  sellfleet <ship_id>      Sell fleet ship (50% value)
  assign_captain <crew_id> <ship_id>   Assign captain to fleet ship
  unassign_captain <ship_id>           Remove captain from ship

${chalk.bold('TRADE ROUTES')}
  create_route <name>      Create new trade route
  add_stop <route_id> <loc_id> <buy|sell|both> [commodities]
  assign_route <route_id> <ship_id>   Start automated trading
  clear_route <ship_id>    Stop automated trading
  list_routes              List all routes
  route_status <route_id>  Show route details

${chalk.bold('FINANCE')}
  credit         Show credit score report
  lenders        List available lenders
  loans          List active loans
  loan <lender> <product> <amount> <term>   Apply for a loan
  pay <loan_id> [amount]   Make loan payment
  payoff <loan_id>         Pay off entire loan

${chalk.bold('GAME')}
  save [slot]    Save game
  load [slot]    Load game
  quit           Save and exit
  help           Show this help
`);
}

function printStatus(game: Game): void {
  const player = game.getPlayer();
  const ship = game.getShip();
  const location = game.getLocation();

  console.log(chalk.bold('═══ STATUS ═══'));
  console.log(`Time: ${game.getFormattedTime()}`);
  console.log(`Credits: ${chalk.yellow(player.credits.toLocaleString())} CGC`);

  if (ship) {
    const shipClass = game.getState().shipClasses[ship.classId];
    console.log();
    console.log(`Ship: ${chalk.cyan(ship.name)} (${shipClass.name})`);
    console.log(`  Hull: ${ship.hull}/${shipClass.hullPoints}`);
    console.log(`  Fuel: ${ship.fuel}/${shipClass.fuelCapacity}`);
    console.log(`  Cargo: ${ship.cargo.used}/${ship.cargo.capacity}`);
    console.log(`  Crew: ${ship.crew.length}/${shipClass.crewMax}`);

    if (ship.travelRoute) {
      const dest = game.getState().locations[ship.travelRoute.to];
      const eta = ship.travelRoute.arrivesAt - game.getState().time;
      console.log(`  ${chalk.blue('In transit')} to ${dest.name} (${eta}h remaining)`);
    } else if (location) {
      console.log(`  ${ship.docked ? chalk.green('Docked') : chalk.yellow('Orbiting')} at ${location.name}`);
    }
  } else {
    console.log();
    console.log(chalk.yellow('No ship! Visit Port Nusantara to buy one.'));
    console.log(`Available ships: ${Object.keys(game.getState().shipClasses).join(', ')}`);
  }
}

function printShip(game: Game): void {
  const ship = game.getShip();
  if (!ship) {
    console.log(chalk.yellow('You don\'t have a ship.'));
    return;
  }

  const shipClass = game.getState().shipClasses[ship.classId];
  console.log(chalk.bold(`═══ ${ship.name} ═══`));
  console.log(`Class: ${shipClass.name}`);
  console.log(`ID: ${ship.id}`);
  console.log();
  console.log(`Hull: ${ship.hull}/${shipClass.hullPoints}`);
  console.log(`Fuel: ${ship.fuel}/${shipClass.fuelCapacity}`);
  console.log(`Cargo: ${ship.cargo.used}/${ship.cargo.capacity} units`);
  console.log(`Crew: ${ship.crew.length} (min: ${shipClass.crewMin}, max: ${shipClass.crewMax})`);
  console.log(`Speed: ${shipClass.speed}x`);
  console.log(`Maintenance: ${shipClass.maintenanceCost} CGC/day`);
}

function printCargo(game: Game): void {
  const ship = game.getShip();
  if (!ship) {
    console.log(chalk.yellow('You don\'t have a ship.'));
    return;
  }

  const commodities = game.getState().commodities;
  console.log(chalk.bold('═══ CARGO HOLD ═══'));
  console.log(`Capacity: ${ship.cargo.used}/${ship.cargo.capacity} units`);
  console.log();

  if (ship.cargo.items.length === 0) {
    console.log(chalk.gray('Cargo hold is empty.'));
  } else {
    for (const item of ship.cargo.items) {
      const com = commodities[item.commodityId];
      const volume = com.volumePerUnit * item.quantity;
      console.log(`  ${com.name}: ${item.quantity} (${volume} units) @ ${item.purchasePrice} CGC each`);
    }
  }
}

function printCrew(game: Game): void {
  const player = game.getPlayer();
  console.log(chalk.bold('═══ CREW ROSTER ═══'));

  if (player.crew.length === 0) {
    console.log(chalk.gray('No crew hired.'));
  } else {
    for (const crew of player.crew) {
      console.log(`  ${crew.name} - ${crew.role} (Skill: ${crew.skill}, Wage: ${crew.wage}/day)`);
      console.log(`    ID: ${crew.id}`);
    }
  }

  console.log();
  const totalWages = player.crew.reduce((sum, c) => sum + c.wage, 0);
  console.log(`Total daily wages: ${totalWages} CGC`);
}

function printMarket(game: Game): void {
  const prices = game.getMarketPrices();
  const ship = game.getShip();
  const commodities = game.getState().commodities;

  if (!prices) {
    console.log(chalk.yellow('No market data available. Travel to a location.'));
    return;
  }

  const location = game.getLocation();
  console.log(chalk.bold(`═══ MARKET: ${location?.name} ═══`));
  console.log();

  const sortedCommodities = Object.entries(prices)
    .map(([id, price]) => ({ id, price, com: commodities[id] }))
    .sort((a, b) => a.com.category.localeCompare(b.com.category));

  let currentCategory = '';
  for (const { id, price, com } of sortedCommodities) {
    if (com.category !== currentCategory) {
      currentCategory = com.category;
      console.log(chalk.gray(`\n[${currentCategory.toUpperCase()}]`));
    }

    const illegal = com.illegal ? chalk.red(' [ILLEGAL]') : '';
    const owned = ship?.cargo.items.find((i) => i.commodityId === id);
    const ownedStr = owned ? chalk.gray(` (have ${owned.quantity})`) : '';

    console.log(`  ${com.name.padEnd(22)} ${price.toString().padStart(6)} CGC${illegal}${ownedStr}`);
  }
}

function printLocation(game: Game): void {
  const location = game.getLocation();
  if (!location) {
    const ship = game.getShip();
    if (ship?.travelRoute) {
      const dest = game.getState().locations[ship.travelRoute.to];
      console.log(chalk.blue(`In transit to ${dest.name}`));
    } else {
      console.log(chalk.yellow('Location unknown.'));
    }
    return;
  }

  const system = game.getState().systems[location.systemId];
  console.log(chalk.bold(`═══ ${location.name} ═══`));
  console.log(`System: ${system.name}`);
  console.log(`Type: ${location.type}`);
  console.log(`Population: ${location.population}/10`);
  console.log(`Tech Level: ${location.techLevel}/5`);
  console.log(`Law Level: ${location.lawLevel}/5`);
  console.log();
  console.log(`Docking Fee: ${location.dockingFee} CGC/day`);
  console.log(`Fuel: ${location.fuelAvailable ? chalk.green('Available') : chalk.red('Unavailable')}`);
  console.log(`Repairs: ${location.repairAvailable ? chalk.green('Available') : chalk.red('Unavailable')}`);

  if (location.dominantFaction) {
    const faction = game.getState().factions[location.dominantFaction];
    console.log(`Faction: ${faction.name}`);
  }

  console.log();
  console.log(chalk.gray(location.description));
}

function printRoutes(game: Game): void {
  const routes = game.getAvailableRoutes();
  const ship = game.getShip();
  const locations = game.getState().locations;
  const currentLoc = ship?.locationId;

  console.log(chalk.bold('═══ AVAILABLE ROUTES ═══'));

  if (routes.length === 0) {
    console.log(chalk.yellow('No routes available from current location.'));
    return;
  }

  for (const route of routes) {
    const destId = route.from === currentLoc ? route.to : route.from;
    const dest = locations[destId];
    const shipSpeed = ship ? game.getState().shipClasses[ship.classId].speed : 1;
    const travelTime = Math.round(route.baseHours / shipSpeed);
    const canAffordFuel = ship ? ship.fuel >= route.fuelCost : false;

    const fuelStatus = canAffordFuel ? chalk.green(`${route.fuelCost} fuel`) : chalk.red(`${route.fuelCost} fuel`);
    const hazard = route.hazardLevel > 0.2 ? chalk.yellow(` ⚠ ${Math.round(route.hazardLevel * 100)}% hazard`) : '';

    console.log(`  ${destId.padEnd(20)} ${travelTime}h  ${fuelStatus}${hazard}`);
    console.log(chalk.gray(`    ${dest.description.slice(0, 60)}...`));
  }
}

function printLog(game: Game, count: number): void {
  const log = game.getLog(count);
  console.log(chalk.bold(`═══ LOG (last ${count}) ═══`));

  for (const entry of log) {
    const time = formatLogTime(entry.time);
    const typeColor = {
      trade: chalk.green,
      travel: chalk.blue,
      event: chalk.yellow,
      crew: chalk.cyan,
      finance: chalk.magenta,
      system: chalk.gray,
    }[entry.type] || chalk.white;

    console.log(`${chalk.gray(time)} ${typeColor(`[${entry.type}]`)} ${entry.message}`);
  }
}

function printShipClasses(game: Game): void {
  const classes = game.getState().shipClasses;
  console.log(chalk.bold('═══ SHIPS FOR SALE ═══'));

  for (const sc of Object.values(classes)) {
    const affordable = game.getPlayer().credits >= sc.basePrice;
    const priceStr = affordable ? chalk.green(`${sc.basePrice.toLocaleString()} CGC`) : chalk.red(`${sc.basePrice.toLocaleString()} CGC`);

    console.log(`\n${chalk.bold(sc.name)} (${sc.id})`);
    console.log(`  ${chalk.gray(sc.description)}`);
    console.log(`  Price: ${priceStr}`);
    console.log(`  Cargo: ${sc.cargoCapacity} | Fuel: ${sc.fuelCapacity} | Hull: ${sc.hullPoints}`);
    console.log(`  Crew: ${sc.crewMin}-${sc.crewMax} | Speed: ${sc.speed}x | Maint: ${sc.maintenanceCost}/day`);
  }
}

function formatLogTime(hours: number): string {
  const days = Math.floor(hours / 24);
  const h = hours % 24;
  return `D${(days + 1).toString().padStart(3, '0')} ${h.toString().padStart(2, '0')}:00`;
}

// ============================================================================
// SAVE/LOAD
// ============================================================================

function ensureSaveDir(): void {
  if (!fs.existsSync(SAVE_DIR)) {
    fs.mkdirSync(SAVE_DIR, { recursive: true });
  }
}

function saveGame(game: Game, slot: string): void {
  ensureSaveDir();
  const savePath = path.join(SAVE_DIR, `${slot}.json`);
  fs.writeFileSync(savePath, game.serialize());
}

function loadGame(slot: string): Game | null {
  const savePath = path.join(SAVE_DIR, `${slot}.json`);
  if (!fs.existsSync(savePath)) {
    return null;
  }
  try {
    const data = fs.readFileSync(savePath, 'utf-8');
    return Game.deserialize(data);
  } catch (e) {
    console.error('Failed to load save:', e);
    return null;
  }
}

// ============================================================================
// STATE QUERIES
// ============================================================================

function queryState(state: any, path: string): any {
  const parts = path.split('.');
  let current = state;

  for (const part of parts) {
    if (current === undefined || current === null) {
      return undefined;
    }
    current = current[part];
  }

  return current;
}
