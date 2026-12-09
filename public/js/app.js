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
    setupBranding();
    setupScheduleEditor();
    setupCalendarPopover();
    setupCopyButtons();
    focusFirstError();
  });

  function setupSidebar() {
    var sidebar = document.getElementById("sidebar");
    var backdrop = document.querySelector(".sidebar-backdrop");
    var root = document.documentElement;
    if (!sidebar) return;

    function isDesktop() {
      return window.matchMedia("(min-width: 901px)").matches;
    }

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

    function setCollapsed(collapsed) {
      if (collapsed) {
        root.dataset.sidebar = "collapsed";
      } else {
        delete root.dataset.sidebar;
      }
      try {
        localStorage.setItem("plantoes-sidebar", collapsed ? "collapsed" : "expanded");
      } catch {
        /* armazenamento indisponível */
      }
    }

    document.querySelectorAll("[data-sidebar-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (isDesktop()) {
          setCollapsed(root.dataset.sidebar !== "collapsed");
        } else {
          open();
        }
      });
    });

    document.querySelectorAll("[data-sidebar-collapse]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (isDesktop()) {
          setCollapsed(root.dataset.sidebar !== "collapsed");
        } else {
          close();
        }
      });
    });

    document.querySelectorAll("[data-sidebar-expand]").forEach(function (button) {
      button.addEventListener("click", function () {
        setCollapsed(false);
      });
    });

    document
      .querySelectorAll("[data-sidebar-close]:not([data-sidebar-collapse])")
      .forEach(function (button) {
        button.addEventListener("click", close);
      });

    sidebar.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        if (!isDesktop()) close();
      });
    });

    window.addEventListener("resize", function () {
      if (isDesktop()) close();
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

  function setupBranding() {
    var form = document.querySelector("[data-branding-form]");
    if (!form) return;

    var hiddenLogo = form.querySelector("[data-logo-data]");
    var fileInput = form.querySelector("[data-logo-input]");
    var preview = form.querySelector("[data-logo-preview]");
    var themePreset = form.querySelector("[data-theme-preset]");
    var presets = form.querySelectorAll("[data-brand-preset]");

    function selectPreset(button) {
      presets.forEach(function (item) {
        item.classList.toggle("is-selected", item === button);
      });
      var primary = form.querySelector("#primaryColor");
      var accent = form.querySelector("#accentColor");
      var sidebar = form.querySelector("#sidebarColor");
      if (primary) primary.value = button.getAttribute("data-primary");
      if (accent) accent.value = button.getAttribute("data-accent");
      if (sidebar) sidebar.value = button.getAttribute("data-sidebar");
      if (themePreset) themePreset.value = button.getAttribute("data-brand-preset");
    }

    presets.forEach(function (button) {
      button.addEventListener("click", function () {
        selectPreset(button);
      });
    });

    ["primaryColor", "accentColor", "sidebarColor"].forEach(function (id) {
      var input = form.querySelector("#" + id);
      if (!input) return;
      input.addEventListener("input", function () {
        if (themePreset) themePreset.value = "custom";
        presets.forEach(function (item) {
          item.classList.remove("is-selected");
        });
      });
    });

    if (fileInput && hiddenLogo && preview) {
      fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;

        if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
          window.alert("Envie uma imagem PNG, JPEG, WEBP ou GIF.");
          fileInput.value = "";
          return;
        }
        if (file.size > 300 * 1024) {
          window.alert("A logo deve ter no máximo 300 KB.");
          fileInput.value = "";
          return;
        }

        var reader = new FileReader();
        reader.addEventListener("load", function () {
          hiddenLogo.value = String(reader.result || "");
          preview.innerHTML = "";
          var image = document.createElement("img");
          image.src = hiddenLogo.value;
          image.alt = "Pré-visualização da logo";
          preview.appendChild(image);
          var remove = form.querySelector('input[name="removeLogo"]');
          if (remove) remove.checked = false;
        });
        reader.addEventListener("error", function () {
          window.alert("Não foi possível ler a imagem. Tente novamente.");
        });
        reader.readAsDataURL(file);
      });
    }
  }

  function setupScheduleEditor() {
    var dataElement = document.getElementById("schedule-presets-data");
    var form = document.querySelector(".schedule-form");
    if (!dataElement || !form) return;

    var presets = {};
    try {
      JSON.parse(dataElement.textContent || "[]").forEach(function (preset) {
        presets[preset.id] = preset;
      });
    } catch {
      return;
    }

    function setValue(name, value) {
      var input = form.querySelector('[name="' + name + '"]');
      if (input) input.value = value || "";
    }

    function fill(preset) {
      var data = preset.data || {};
      var weekdays = data.weekdays || {};
      ["0", "1", "2", "3", "4", "5", "6"].forEach(function (key) {
        var intervals = weekdays[key] || [];
        for (var index = 0; index < 3; index += 1) {
          var interval = intervals[index];
          setValue("d" + key + "s" + index, interval ? interval.start : "");
          setValue("d" + key + "e" + index, interval ? interval.end : "");
        }
      });
      var holidays = data.holidays || [];
      for (var index = 0; index < 3; index += 1) {
        var interval = holidays[index];
        setValue("hs" + index, interval ? interval.start : "");
        setValue("he" + index, interval ? interval.end : "");
      }

      var nameInput = form.querySelector('[name="name"]');
      var descriptionInput = form.querySelector('[name="description"]');
      if (nameInput && !nameInput.value.trim()) nameInput.value = preset.name || "";
      if (descriptionInput && !descriptionInput.value.trim()) {
        descriptionInput.value = preset.description || "";
      }
    }

    form.querySelectorAll("[data-schedule-preset]").forEach(function (button) {
      button.addEventListener("click", function () {
        var preset = presets[button.getAttribute("data-schedule-preset")];
        if (preset) fill(preset);
      });
    });

    var clearButton = form.querySelector("[data-schedule-clear]");
    if (clearButton) {
      clearButton.addEventListener("click", function () {
        form.querySelectorAll('input[type="time"]').forEach(function (input) {
          input.value = "";
        });
      });
    }
  }

  function setupCalendarPopover() {
    var popover = document.getElementById("calendar-popover");
    if (!popover) return;
    var cells = document.querySelectorAll("[data-calendar-detail]");
    if (!cells.length) return;

    var activeCell = null;

    function field(name) {
      return popover.querySelector('[data-cal-field="' + name + '"]');
    }

    function setField(name, value) {
      var element = field(name);
      if (element) element.textContent = value || "—";
    }

    function isMobile() {
      return window.matchMedia("(max-width: 640px)").matches;
    }

    function position() {
      if (!activeCell) return;
      if (isMobile()) {
        popover.classList.add("is-sheet");
        popover.style.left = "";
        popover.style.top = "";
        popover.style.width = "";
        return;
      }

      popover.classList.remove("is-sheet");
      var rect = activeCell.getBoundingClientRect();
      var width = Math.min(320, window.innerWidth - 24);
      var height = popover.offsetHeight || 240;
      var left = rect.left + rect.width / 2 - width / 2;
      left = Math.max(12, Math.min(left, window.innerWidth - width - 12));
      var top = rect.bottom + 10;
      if (top + height > window.innerHeight - 12) {
        top = Math.max(12, rect.top - height - 10);
      }
      popover.style.width = width + "px";
      popover.style.left = left + "px";
      popover.style.top = top + "px";
    }

    function open(cell) {
      activeCell = cell;
      var tech = cell.getAttribute("data-tech") || "";
      var holiday = cell.getAttribute("data-holiday") || "";
      var color = cell.getAttribute("data-color") || "var(--brand)";

      setField("date", cell.getAttribute("data-date-label"));
      setField("title", tech || "Sem plantão definido");
      setField(
        "sector",
        tech ? cell.getAttribute("data-sector") : "Nenhum técnico definido para esta data.",
      );
      setField("period", cell.getAttribute("data-period"));
      setField("hours", cell.getAttribute("data-hours"));
      setField("schedule", cell.getAttribute("data-schedule"));
      setField("holiday", holiday);

      var holidayRow = popover.querySelector('[data-cal-row="holiday"]');
      if (holidayRow) holidayRow.hidden = !holiday;

      var link = field("link");
      if (link) {
        var date = cell.getAttribute("data-date") || "";
        link.href = "/plantao?year=" + (date.slice(0, 4) || new Date().getFullYear());
      }

      popover.style.setProperty("--cal-tech", color);
      popover.hidden = false;
      position();
      popover.focus({ preventScroll: true });
    }

    function close() {
      popover.hidden = true;
      activeCell = null;
    }

    cells.forEach(function (cell) {
      cell.addEventListener("click", function (event) {
        event.preventDefault();
        open(cell);
      });
      cell.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open(cell);
        }
      });
    });

    var closeButton = popover.querySelector("[data-cal-popover-close]");
    if (closeButton) closeButton.addEventListener("click", close);

    document.addEventListener("click", function (event) {
      if (popover.hidden) return;
      if (popover.contains(event.target)) return;
      if (event.target.closest && event.target.closest("[data-calendar-detail]")) return;
      close();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !popover.hidden) close();
    });

    window.addEventListener("scroll", position, { passive: true });
    window.addEventListener("resize", position);
  }

  function setupCopyButtons() {
    document.querySelectorAll("[data-copy]").forEach(function (button) {
      button.addEventListener("click", function () {
        var target = document.getElementById(button.getAttribute("data-copy"));
        if (!target) return;
        var value = target.value || target.textContent || "";

        function done() {
          var original = button.textContent;
          button.textContent = "Copiado!";
          window.setTimeout(function () {
            button.textContent = original;
          }, 1800);
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(value)
            .then(done)
            .catch(function () {
              target.focus();
              target.select();
            });
          return;
        }

        target.focus();
        target.select();
        try {
          document.execCommand("copy");
          done();
        } catch {
          /* seleção manual */
        }
      });
    });

    document.querySelectorAll("[data-select-on-focus]").forEach(function (input) {
      input.addEventListener("focus", function () {
        input.select();
      });
    });
  }

  function focusFirstError() {
    var invalid = document.querySelector('[aria-invalid="true"]');
    if (invalid && typeof invalid.focus === "function") {
      invalid.focus({ preventScroll: false });
    }
  }
})();
