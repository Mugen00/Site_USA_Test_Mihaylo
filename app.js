const applyDesignSystem = async () => {
  const yearNode = document.getElementById("footerYear");
  if (yearNode) yearNode.textContent = new Date().getFullYear().toString();

  try {
    const response = await fetch("design-system.json", { cache: "no-store" });
    if (!response.ok) return;

    const designSystem = await response.json();
    const cssVariables = designSystem.cssVariables || {};
    const content = designSystem.content || {};

    Object.entries(cssVariables).forEach(([variableName, variableValue]) => {
      document.documentElement.style.setProperty(`--ds-${variableName}`, String(variableValue));
    });

    const brandName = content.brandName || "";
    const tagline = content.tagline || "";
    const contacts = content.contacts || {};

    const brandNode = document.getElementById("brandName");
    const footerBrandNode = document.getElementById("footerBrandName");
    const footerTaglineNode = document.getElementById("footerTagline");
    const headerPhoneNode = document.getElementById("headerPhone");
    const footerPhoneNode = document.getElementById("footerPhone");
    const footerEmailNode = document.getElementById("footerEmail");
    const footerAddressNode = document.getElementById("footerAddress");
    const footerHoursNode = document.getElementById("footerHours");

    if (brandNode && brandName) brandNode.textContent = brandName;
    if (footerBrandNode && brandName) footerBrandNode.textContent = brandName;
    if (footerTaglineNode && tagline) footerTaglineNode.textContent = tagline;

    if (headerPhoneNode && contacts.phoneDisplay) {
      headerPhoneNode.textContent = `Call Now: ${contacts.phoneDisplay}`;
      if (contacts.phoneLink) headerPhoneNode.setAttribute("href", `tel:${contacts.phoneLink}`);
    }

    if (footerPhoneNode && contacts.phoneDisplay) {
      footerPhoneNode.textContent = contacts.phoneDisplay;
      if (contacts.phoneLink) footerPhoneNode.setAttribute("href", `tel:${contacts.phoneLink}`);
    }

    if (footerEmailNode && contacts.email) {
      footerEmailNode.textContent = contacts.email;
      footerEmailNode.setAttribute("href", `mailto:${contacts.email}`);
    }

    if (footerAddressNode && contacts.address) footerAddressNode.textContent = contacts.address;
    if (footerHoursNode && contacts.hours) footerHoursNode.textContent = contacts.hours;
  } catch (error) {
    console.warn("Design system loading skipped:", error);
  }
};

const validateName = (input) => {
  const value = input.value.trim();
  const valid = /^[\p{L}][\p{L}\p{M}\s'.-]{1,}$/u.test(value);
  input.setCustomValidity(valid ? "" : "Please enter your name (at least 2 characters).");
};

const validatePhone = (input) => {
  const value = input.value.trim();
  const usPhonePattern = /^\+1\s?(?:\([2-9]\d{2}\)|[2-9]\d{2})[-.\s]?[2-9]\d{2}[-.\s]?\d{4}$/;
  const onlyDigits = value.replace(/\D/g, "").slice(-10);
  const repeated = /^(\d)\1{9}$/.test(onlyDigits);

  const valid = usPhonePattern.test(value) && !repeated;
  input.setCustomValidity(valid ? "" : "Use a valid U.S. phone format starting with +1.");
};

const validateProblem = (input) => {
  const value = input.value.trim();
  const valid = value.length >= 10;
  input.setCustomValidity(valid ? "" : "Please describe the issue in at least 10 characters.");
};

const setupFormValidation = () => {
  const form = document.getElementById("bookingForm");
  if (!form) return;

  const nameInput = form.querySelector("#name");
  const phoneInput = form.querySelector("#phone");
  const problemInput = form.querySelector("#problem");
  const formStatus = form.querySelector("#formStatus");

  const runValidation = () => {
    validateName(nameInput);
    validatePhone(phoneInput);
    validateProblem(problemInput);
  };

  [nameInput, phoneInput, problemInput].forEach((input) => {
    input.addEventListener("blur", runValidation);
    input.addEventListener("input", () => {
      runValidation();
      if (formStatus) formStatus.classList.add("d-none");
    });
  });

  form.addEventListener("submit", (event) => {
    runValidation();

    if (!form.checkValidity()) {
      event.preventDefault();
      event.stopPropagation();
      if (formStatus) formStatus.classList.add("d-none");
    } else {
      event.preventDefault();
      if (formStatus) {
        formStatus.textContent = "Thank you. Your request was validated successfully.";
        formStatus.classList.remove("d-none");
      }
      form.reset();
      [nameInput, phoneInput, problemInput].forEach((input) => input.setCustomValidity(""));
      form.classList.remove("was-validated");
      return;
    }

    form.classList.add("was-validated");
  });
};

const setupMotion = () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const header = document.querySelector(".site-header");
  const revealNodes = Array.from(document.querySelectorAll("[data-reveal]"));
  const body = document.body;
  let lastScrollY = window.scrollY;
  let scrollingDown = true;

  if (header) {
    const syncHeaderState = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 24);
      scrollingDown = window.scrollY >= lastScrollY;
      lastScrollY = window.scrollY;
    };

    syncHeaderState();
    window.addEventListener("scroll", syncHeaderState, { passive: true });
  } else {
    window.addEventListener(
      "scroll",
      () => {
        scrollingDown = window.scrollY >= lastScrollY;
        lastScrollY = window.scrollY;
      },
      { passive: true }
    );
  }

  if (reduceMotion) {
    revealNodes.forEach((node) => node.classList.add("is-visible"));
    return;
  }

  body.classList.add("motion-enabled");

  revealNodes.forEach((node, index) => {
    const explicitOrder = node.getAttribute("data-reveal-order");
    node.style.setProperty("--reveal-order", explicitOrder ?? String(index % 6));
    const nodeTop = node.getBoundingClientRect().top;
    if (nodeTop <= window.innerHeight * 0.82) {
      node.classList.add("is-visible");
    }
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        if (entry.target.classList.contains("is-visible")) {
          observer.unobserve(entry.target);
          return;
        }
        if (scrollingDown) {
          entry.target.classList.add("reveal-with-fade");
        }
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.18,
      rootMargin: "0px 0px -8% 0px"
    }
  );

  revealNodes.forEach((node) => observer.observe(node));
};

document.addEventListener("DOMContentLoaded", async () => {
  await applyDesignSystem();
  setupFormValidation();
  setupMotion();
});
