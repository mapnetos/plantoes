(function () {
  "use strict";

  function onReady(callback) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", callback, { once: true });
    } else {
      callback();
    }
  }

  onReady(function () {
    setupSidebar();
    setupTheme();
    setupFlash();
    setupConfirmations();
    setupPasswordToggles();
    setupColorPicker();
    setupAutoSubmit();
    setupPrint();
    setupLoginForm();
    focusFirstError();
  });

  function setupSidebar() {
    var sidebar = document.getElementById("sidebar");
    var backdrop = document.querySelector(".sidebar-backdrop");
    if (!sidebar) return;

    function open() {
      sidebar.classList.add("is-open");
      if (backdrop) backdrop.hidden = false;
      document.body.style.overflow = "hidden";
    }

    function close() {
      sidebar.classList.remove("is-open");
      if (backdrop) backdrop.hidden = true;
      document.body.style.overflow = "";
    }

    document.querySelectorAll("[data-sidebar-toggle]").forEach(function (button) {
      button.addEventListener("click", open);
    });

    document.querySelectorAll("[data-sidebar-close]").forEach(function (button) {
      button.addEventListener("click", close);
    });

    sidebar.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        if (window.matchMedia("(max-width: 1080px)").matches) close();
      });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") close();
    });
  }

  function setupTheme() {
    var root = document.documentElement;
    var buttons = document.querySelectorAll("[data-theme-toggle]");

    function current() {
      return root.dataset.theme === "dark" ? "dark" : "light";
    }

    function updateLabels() {
      var next = current() === "dark" ? "claro" : "escuro";
      buttons.forEach(function (button) {
        button.setAttribute("aria-label", "Ativar tema " + next);
        button.setAttribute("title", "Ativar tema " + next);
      });
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        var next = current() === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        try {
          localStorage.setItem("plantoes-theme", next);
        } catch {
          /* armazenamento indisponível */
        }
        updateLabels();
      });
    });

    updateLabels();
  }

  function setupFlash() {
    document.querySelectorAll("[data-flash]").forEach(function (flash) {
      var close = flash.querySelector("[data-dismiss]");

      function hide() {
        flash.classList.add("is-hiding");
        window.setTimeout(function () {
          flash.remove();
        }, 240);
      }

      if (close) close.addEventListener("click", hide);
      window.setTimeout(hide, 7000);
    });
  }

  function setupConfirmations() {
    document.querySelectorAll("form").forEach(function (form) {
      form.addEventListener("submit", function (event) {
        var message = form.getAttribute("data-confirm");
        if (message && !window.confirm(message)) {
          event.preventDefault();
          return;
        }

        var submit = form.querySelector("[data-submit-button]");
        if (submit) {
          window.setTimeout(function () {
            submit.disabled = true;
            if (!submit.dataset.originalLabel) {
              submit.dataset.originalLabel = submit.textContent.trim();
            }
            submit.textContent = "Salvando...";
          }, 0);
        }
      });
    });

    document.querySelectorAll("[data-confirm]").forEach(function (element) {
      if (element.tagName === "FORM") return;
      element.addEventListener("click", function (event) {
        var message = element.getAttribute("data-confirm");
        if (message && !window.confirm(message)) {
          event.preventDefault();
        }
      });
    });
  }

  function setupPasswordToggles() {
    document.querySelectorAll("[data-toggle-password]").forEach(function (button) {
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("data-toggle-password"));
        if (!input) return;
        var showing = input.type === "text";
        input.type = showing ? "password" : "text";
        button.textContent = showing ? "Mostrar" : "Ocultar";
        input.focus();
      });
    });
  }

  function contrast(hex) {
    var normalized = String(hex || "").replace("#", "");
    if (normalized.length !== 6) return "#ffffff";
    var r = parseInt(normalized.slice(0, 2), 16) / 255;
    var g = parseInt(normalized.slice(2, 4), 16) / 255;
    var b = parseInt(normalized.slice(4, 6), 16) / 255;
    function linear(channel) {
      return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    }
    var luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    return luminance > 0.45 ? "#0b1f2a" : "#ffffff";
  }

  function setupColorPicker() {
    var input = document.getElementById("color");
    if (!input) return;

    var wrapper = input.closest(".color-field");
    var preview = wrapper ? wrapper.querySelector(".color-preview") : null;
    var valueLabel = wrapper ? wrapper.querySelector("[data-color-value]") : null;
    var swatches = wrapper ? wrapper.querySelectorAll("[data-color-swatch]") : [];

    function apply(color) {
      input.value = color;
      if (valueLabel) valueLabel.textContent = color;
      if (preview) {
        preview.style.background = color;
        var label = preview.querySelector("span");
        if (label) label.style.color = contrast(color);
      }
      swatches.forEach(function (swatch) {
        swatch.classList.toggle(
          "is-selected",
          swatch.getAttribute("data-color-swatch").toLowerCase() === color.toLowerCase(),
        );
      });
    }

    input.addEventListener("input", function () {
      apply(input.value);
    });

    swatches.forEach(function (swatch) {
      swatch.addEventListener("click", function () {
        apply(swatch.getAttribute("data-color-swatch"));
      });
    });
  }

  function setupAutoSubmit() {
    document.querySelectorAll("[data-auto-submit]").forEach(function (control) {
      control.addEventListener("change", function () {
        var form = control.form;
        if (!form) return;
        if (typeof form.requestSubmit === "function") {
          form.requestSubmit();
        } else {
          form.submit();
        }
      });
    });
  }

  function setupPrint() {
    document.querySelectorAll("[data-print]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.print();
      });
    });
  }

  function setupLoginForm() {
    var form = document.querySelector("[data-login-form]");
    if (!form) return;

    form.addEventListener("submit", function () {
      var button = form.querySelector("[data-submit-button]");
      if (!button) return;
      window.setTimeout(function () {
        button.disabled = true;
        button.textContent = "Entrando...";
      }, 0);
    });
  }

  function focusFirstError() {
    var invalid = document.querySelector('[aria-invalid="true"]');
    if (invalid && typeof invalid.focus === "function") {
      invalid.focus({ preventScroll: false });
    }
  }
})();
