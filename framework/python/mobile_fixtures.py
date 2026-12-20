"""The phone's Python tests' fixtures (md/plans/mobile-app-plan.md, Part 6).

config/pytest-mobile.ini loads this as a pytest plugin after
playground_fixtures, which gives the run its own bank (bank_server.py), the
bank's Python SDK clients (`new_client`) and the [RESULT] block. This adds the
phone:

- `phone_session`: one Appium session for the run (Appium's Python client), on
  the emulator scripts/mobile/test.js chose (MOBILE_UDID), with the app it just
  built; the phone's 127.0.0.1:4173 forwarded to the run's bank with
  `adb reverse`, and the forward removed at the end.
- `phone`: for each test, the app's data cleared (no cookie, so signed out;
  Android asks for permissions afresh) and the app started, so no two tests
  share data (the iron rule), as framework/mobile/wdio.conf.ts does for the
  TypeScript phone tests.

Every wait is for the real thing (an element, its text), never the clock (the
iron rule against flaky tests, 2026-12-13).
"""

# The environment, random run keys, running adb, paths, and types.
import os
import secrets
import subprocess
from pathlib import Path
from typing import Iterator

# pytest, Appium's Python client, and Selenium's waits.
import pytest
from appium import webdriver
from appium.options.android import UiAutomator2Options
from appium.webdriver.common.appiumby import AppiumBy
from selenium.webdriver.common.actions import interaction
from selenium.webdriver.common.actions.action_builder import ActionBuilder
from selenium.webdriver.common.actions.pointer_input import PointerInput
from selenium.webdriver.remote.webelement import WebElement
from selenium.webdriver.support import expected_conditions
from selenium.webdriver.support.ui import WebDriverWait

# The [RESULT] block, and the run's bank.
import result_block
from bank_server import BankServer

# The repository, the app scripts/mobile/test.js builds, and its Android id
# (mobile/app.json).
ROOT = Path(__file__).resolve().parents[2]
APK = ROOT / "mobile" / "android" / "app" / "build" / "outputs" / "apk" / "release" / "app-release.apk"
APP_ID = "com.agentssandbox.sandboxbank"

# The port the app calls on the phone (BANK_URL in mobile/src/api.ts), and
# Appium, which scripts/mobile/test.js starts on this computer only.
PHONE_BANK_PORT = 4173
APPIUM_URL = "http://127.0.0.1:4723"

# How long a check may wait for the app (the TypeScript tests' waitforTimeout).
WAIT_S = 15


# Runs adb on the run's emulator; what it printed.
def adb(*args: str) -> str:
    tools = Path(os.environ.get("ANDROID_HOME", "")) / "platform-tools"
    exe = tools / ("adb.exe" if os.name == "nt" else "adb")
    serial = ["-s", os.environ["MOBILE_UDID"]] if os.environ.get("MOBILE_UDID") else []
    done = subprocess.run([str(exe), *serial, *args], check=True, capture_output=True, text=True)
    return done.stdout


# A run key of the test's own, never a fixed one (the iron rule).
def unique_run_key(label: str) -> str:
    return f"py-mobile-{label}-{os.getpid()}-{secrets.token_hex(6)}"


# Money the way the app shows it for a new customer: US dollars.
def usd(cents: int) -> str:
    return f"${cents / 100:,.2f}"


# The app as a test uses it: its parts by testID (Android's resource-id),
# waits for what shows, and the app's own link.
class Phone:
    def __init__(self, driver: webdriver.Remote) -> None:
        self.driver = driver

    # Waits until the part with this testID shows, and returns it.
    def shown(self, test_id: str) -> WebElement:
        return WebDriverWait(self.driver, WAIT_S).until(
            expected_conditions.visibility_of_element_located((AppiumBy.ID, test_id)),
            message=f"{test_id} never showed",
        )

    # Waits until the part with this testID says exactly this.
    def says(self, test_id: str, text: str) -> None:
        WebDriverWait(self.driver, WAIT_S).until(
            lambda driver: driver.find_element(AppiumBy.ID, test_id).text == text,
            message=f"{test_id} never said {text!r}",
        )

    # Taps the part with this testID once it shows.
    def tap(self, test_id: str) -> None:
        self.shown(test_id).click()

    # Types into the box with this testID.
    def type(self, test_id: str, text: str) -> None:
        box = self.shown(test_id)
        box.clear()
        box.send_keys(text)

    # Android's Back button.
    def back(self) -> None:
        self.driver.back()

    # Opens the app's link with the test's run key (sandboxbank://open?runKey=…),
    # after the app's first screen shows: a link sent while it starts is lost.
    def open_with_run_key(self, run_key: str) -> None:
        WebDriverWait(self.driver, 30).until(
            lambda driver: driver.find_elements(AppiumBy.ID, "login-page")
            or driver.find_elements(AppiumBy.ID, "home-page"),
            message="the app never showed its first screen",
        )
        result_block.fact("runKey", run_key)
        self.driver.execute_script(
            "mobile: deepLink",
            {"url": f"sandboxbank://open?runKey={run_key}", "package": APP_ID},
        )

    # Signs in by typing, the way a person does; done when Home greets them.
    def sign_in(self, email: str, password: str, first_name: str) -> None:
        self.type("login-email", email)
        self.type("login-password", password)
        self.tap("login-submit")
        self.says("home-greeting", f"Hi, {first_name}")


# Starts the run on a clean screen: the notification panel closed, and a finger a
# stopped run may have left on the screen lifted, or Android throws the first tap
# away (startOnCleanScreen in framework/mobile/android.ts explains it).
def start_on_clean_screen(driver: webdriver.Remote) -> None:
    driver.execute_script("mobile: statusBar", {"command": "collapse"})
    actions = ActionBuilder(
        driver, mouse=PointerInput(interaction.POINTER_TOUCH, "finger")
    )
    half_way_down = driver.get_window_size()["height"] // 2
    actions.pointer_action.move_to_location(1, half_way_down)
    actions.pointer_action.pointer_down().pointer_up()
    actions.perform()


# One phone session for the run, with the phone pointed at the run's bank.
@pytest.fixture(scope="session")
def phone_session(bank: BankServer) -> Iterator[webdriver.Remote]:
    adb("reverse", f"tcp:{PHONE_BANK_PORT}", f"tcp:{bank.port}")
    options = UiAutomator2Options()
    options.app = str(APK)
    if os.environ.get("MOBILE_UDID"):
        options.udid = os.environ["MOBILE_UDID"]
    # The APK just built, always; testIDs are plain resource-ids.
    options.set_capability("appium:enforceAppInstall", True)
    options.set_capability("appium:disableIdLocatorAutocompletion", True)
    options.set_capability("appium:newCommandTimeout", 120)
    driver = webdriver.Remote(APPIUM_URL, options=options)
    try:
        start_on_clean_screen(driver)
        yield driver
    finally:
        driver.quit()
        try:
            adb("reverse", "--remove", f"tcp:{PHONE_BANK_PORT}")
        except subprocess.CalledProcessError:
            pass  # The emulator may already be gone.


# Each test: the app cleared and started again.
@pytest.fixture
def phone(phone_session: webdriver.Remote) -> Phone:
    phone_session.execute_script("mobile: clearApp", {"appId": APP_ID})
    phone_session.execute_script("mobile: activateApp", {"appId": APP_ID})
    return Phone(phone_session)
