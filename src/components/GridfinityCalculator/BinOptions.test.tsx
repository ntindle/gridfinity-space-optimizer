/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BinOptions from './BinOptions';

const renderOptions = (overrides: Partial<ComponentProps<typeof BinOptions>> = {}) => {
  const props = {
    useHalfSize: false,
    setUseHalfSize: vi.fn(),
    preferHalfSize: false,
    setPreferHalfSize: vi.fn(),
    preferUniformBaseplates: false,
    setPreferUniformBaseplates: vi.fn(),
    labelTabs: false,
    setLabelTabs: vi.fn(),
    dividerCount: 0,
    setDividerCount: vi.fn(),
    lids: false,
    setLids: vi.fn(),
    magnets: false,
    setMagnets: vi.fn(),
    magnetDiameter: 6,
    setMagnetDiameter: vi.fn(),
    magnetThickness: 2,
    setMagnetThickness: vi.fn(),
    screws: false,
    setScrews: vi.fn(),
    scoop: false,
    setScoop: vi.fn(),
    vaseMode: false,
    setVaseMode: vi.fn(),
    connectors: false,
    setConnectors: vi.fn(),
    baseplateMagnets: false,
    setBaseplateMagnets: vi.fn(),
    baseplateScrews: false,
    setBaseplateScrews: vi.fn(),
    stackBins: false,
    spacerless: false,
    setSpacerless: vi.fn(),
    laserCut: false,
    setLaserCut: vi.fn(),
    laserThickness: 3,
    setLaserThickness: vi.fn(),
    foamSheet: false,
    setFoamSheet: vi.fn(),
    foamThickness: 25,
    setFoamThickness: vi.fn(),
    ...overrides,
  };
  render(<BinOptions {...props} />);
  return props;
};

describe('BinOptions', () => {
  it('describes each option on its switch', () => {
    renderOptions();
    expect(screen.getByRole('switch', { name: 'Half-size grid' })).toHaveAccessibleDescription(
      /21 × 21 mm grid/
    );
    expect(screen.getByRole('switch', { name: 'Uniform baseplates' })).toBeEnabled();
  });

  it('keeps the gap filler setting when the half-size grid is switched on', async () => {
    const user = userEvent.setup();
    const props = renderOptions({ preferHalfSize: true });

    await user.click(screen.getByRole('switch', { name: 'Half-size grid' }));

    expect(props.setUseHalfSize).toHaveBeenCalledWith(true);
    expect(props.setPreferHalfSize).not.toHaveBeenCalled();
  });

  it('disables the gap filler unchecked on a half-size grid, since it has no effect', () => {
    renderOptions({ useHalfSize: true, preferHalfSize: true });
    const filler = screen.getByRole('switch', { name: 'Fill gaps with half-size baseplates' });

    expect(filler).toBeDisabled();
    expect(filler).not.toBeChecked();
    expect(filler).toHaveAccessibleDescription(/Not used with a half-size grid/);
  });

  it('switches the half-size grid off when the gap filler is switched on', async () => {
    const user = userEvent.setup();
    const props = renderOptions({ useHalfSize: false });

    await user.click(screen.getByRole('switch', { name: 'Fill gaps with half-size baseplates' }));

    expect(props.setPreferHalfSize).toHaveBeenCalledWith(true);
    expect(props.setUseHalfSize).toHaveBeenCalledWith(false);
  });

  it('toggles spacerless fitting', async () => {
    const user = userEvent.setup();
    const props = renderOptions();

    await user.click(screen.getByRole('switch', { name: 'Spacerless fitting' }));

    expect(props.setSpacerless).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Spacerless fitting' })).toHaveAccessibleDescription(
      /instead of printing spacers/
    );
  });

  it('toggles laser-cut bins and steps the material thickness', async () => {
    const user = userEvent.setup();
    const props = renderOptions({ laserCut: true });

    expect(screen.getByRole('switch', { name: 'Laser-cut bins' })).toHaveAccessibleDescription(
      /no stacking lip/
    );
    await user.click(screen.getByRole('button', { name: 'Thicker material' }));
    expect(props.setLaserThickness).toHaveBeenCalledWith(4);
    await user.click(screen.getByRole('button', { name: 'Thinner material' }));
    expect(props.setLaserThickness).toHaveBeenCalledWith(2);
  });

  it('disables the thickness stepper while laser-cut bins are off', () => {
    renderOptions();
    expect(screen.getByRole('button', { name: 'Thicker material' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Thinner material' })).toBeDisabled();
  });

  it('toggles the foam insert sheet and steps the foam thickness', async () => {
    const user = userEvent.setup();
    const props = renderOptions({ foamSheet: true });

    expect(screen.getByRole('switch', { name: 'Foam insert sheet' })).toHaveAccessibleDescription(
      /cut from foam/
    );
    await user.click(screen.getByRole('button', { name: 'Thicker foam' }));
    expect(props.setFoamThickness).toHaveBeenCalledWith(30);
    await user.click(screen.getByRole('button', { name: 'Thinner foam' }));
    expect(props.setFoamThickness).toHaveBeenCalledWith(20);
  });

  it('disables the foam stepper while the foam insert sheet is off', () => {
    renderOptions();
    expect(screen.getByRole('button', { name: 'Thicker foam' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Thinner foam' })).toBeDisabled();
  });

  it('disables the gap filler while spacerless fitting is on', () => {
    renderOptions({ spacerless: true, preferHalfSize: true });
    const filler = screen.getByRole('switch', { name: 'Fill gaps with half-size baseplates' });
    expect(filler).toBeDisabled();
    expect(filler).not.toBeChecked();
  });

  it('toggles label tabs on bins', async () => {
    const user = userEvent.setup();
    const props = renderOptions();

    await user.click(screen.getByRole('switch', { name: 'Label tabs on bins' }));

    expect(props.setLabelTabs).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Label tabs on bins' })).toHaveAccessibleDescription(
      /raised tab above the stacking lip/
    );
  });

  it('toggles scoop in bins', async () => {
    const user = userEvent.setup();
    const props = renderOptions();

    await user.click(screen.getByRole('switch', { name: 'Scoop in bins' }));

    expect(props.setScoop).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Scoop in bins' })).toHaveAccessibleDescription(
      /dips to half its height/
    );
  });

  it('toggles connectors between baseplates', async () => {
    const user = userEvent.setup();
    const props = renderOptions();

    await user.click(screen.getByRole('switch', { name: 'Connectors between baseplates' }));

    expect(props.setConnectors).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Connectors between baseplates' })).toHaveAccessibleDescription(
      /dovetail tab/
    );
  });

  it('toggles vase-mode bins', async () => {
    const user = userEvent.setup();
    const props = renderOptions();

    await user.click(screen.getByRole('switch', { name: 'Vase-mode bins' }));

    expect(props.setVaseMode).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toHaveAccessibleDescription(
      /single 0.45 mm wall/
    );
  });

  it('disables label tabs and dividers when vase mode is on', () => {
    renderOptions({ vaseMode: true });
    expect(screen.getByRole('switch', { name: 'Label tabs on bins' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Label tabs on bins' })).toHaveAccessibleDescription(
      /nothing to hold a tab/
    );
    expect(screen.getByRole('button', { name: 'More dividers' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toBeEnabled();
  });

  it('disables vase mode when label tabs are on', () => {
    renderOptions({ labelTabs: true });
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toHaveAccessibleDescription(
      /nothing to hold a tab/
    );
    expect(screen.getByRole('switch', { name: 'Label tabs on bins' })).toBeEnabled();
  });

  it('disables vase mode when dividers are on', () => {
    renderOptions({ dividerCount: 2 });
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toHaveAccessibleDescription(
      /no dividers to print/
    );
  });

  it('disables label tabs when scoop is on, and scoop when label tabs are on', () => {
    renderOptions({ scoop: true });
    expect(screen.getByRole('switch', { name: 'Label tabs on bins' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Label tabs on bins' })).toHaveAccessibleDescription(
      /float above the dipped front wall/
    );
    expect(screen.getByRole('switch', { name: 'Scoop in bins' })).toBeEnabled();
  });

  it('disables scoop when label tabs are on', () => {
    renderOptions({ labelTabs: true });
    expect(screen.getByRole('switch', { name: 'Scoop in bins' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Scoop in bins' })).toHaveAccessibleDescription(
      /float above the dipped front wall/
    );
    expect(screen.getByRole('switch', { name: 'Label tabs on bins' })).toBeEnabled();
  });

  it('disables vase mode when scoop is on, and scoop when vase mode is on', () => {
    renderOptions({ scoop: true });
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toHaveAccessibleDescription(
      /scoop in bins/
    );
    expect(screen.getByRole('switch', { name: 'Scoop in bins' })).toBeEnabled();
  });

  it('disables scoop when vase mode is on', () => {
    renderOptions({ vaseMode: true });
    expect(screen.getByRole('switch', { name: 'Scoop in bins' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Scoop in bins' })).toHaveAccessibleDescription(
      /vase-mode bins/
    );
    expect(screen.getByRole('switch', { name: 'Vase-mode bins' })).toBeEnabled();
  });

  it('disables label tabs when stacked bins are on', () => {
    renderOptions({ stackBins: true });
    const toggle = screen.getByRole('switch', { name: 'Label tabs on bins' });
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAccessibleDescription(/cannot stack on top of a tabbed bin/);
  });

  it('steps the divider count up and down', async () => {
    const user = userEvent.setup();
    const props = renderOptions({ dividerCount: 1 });

    await user.click(screen.getByRole('button', { name: 'More dividers' }));
    expect(props.setDividerCount).toHaveBeenCalledWith(2);
    await user.click(screen.getByRole('button', { name: 'Fewer dividers' }));
    expect(props.setDividerCount).toHaveBeenCalledWith(0);
  });

  it('disables the divider stepper at the bounds', () => {
    renderOptions({ dividerCount: 0 });
    expect(screen.getByRole('button', { name: 'Fewer dividers' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'More dividers' })).toBeEnabled();
  });

  it('toggles lids for bins', async () => {
    const user = userEvent.setup();
    const props = renderOptions();

    await user.click(screen.getByRole('switch', { name: 'Lids for bins' }));

    expect(props.setLids).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Lids for bins' })).toHaveAccessibleDescription(
      /flat 3 mm cover lid/
    );
  });

  it('toggles magnet holes in bins', async () => {
    const user = userEvent.setup();
    const props = renderOptions();

    await user.click(screen.getByRole('switch', { name: 'Magnet holes in bins' }));

    expect(props.setMagnets).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Magnet holes in bins' })).toHaveAccessibleDescription(
      /Ø6.2 mm magnet pocket/
    );
  });

  it('hides the magnet size steppers when magnet holes are off', () => {
    renderOptions();
    expect(screen.queryByRole('button', { name: 'Larger magnet diameter' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Thicker magnet' })).toBeNull();
  });

  it('shows magnet size steppers when magnet holes are on', async () => {
    const user = userEvent.setup();
    const props = renderOptions({ magnets: true });
    expect(screen.getByRole('button', { name: 'Larger magnet diameter' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Thicker magnet' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Larger magnet diameter' }));
    expect(props.setMagnetDiameter).toHaveBeenCalledWith(6.5);
    await user.click(screen.getByRole('button', { name: 'Thicker magnet' }));
    expect(props.setMagnetThickness).toHaveBeenCalledWith(2.5);
  });

  it('disables the magnet size steppers at the bounds and describes the pocket', () => {
    renderOptions({ magnets: true, magnetDiameter: 8, magnetThickness: 1 });
    expect(screen.getByRole('button', { name: 'Larger magnet diameter' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Smaller magnet diameter' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Thinner magnet' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Thicker magnet' })).toBeEnabled();
    expect(screen.getByRole('switch', { name: 'Magnet holes in bins' })).toHaveAccessibleDescription(
      /Ø8.2 mm magnet pocket, 1 mm deep/
    );
  });

  it('toggles screw holes in bins', async () => {
    const user = userEvent.setup();
    const props = renderOptions();

    await user.click(screen.getByRole('switch', { name: 'Screw holes in bins' }));

    expect(props.setScrews).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: 'Screw holes in bins' })).toHaveAccessibleDescription(
      /Ø3.2 mm hole through the floor/
    );
  });

  it('disables uniform baseplates on a half-size grid, since it has no effect', () => {
    renderOptions({ useHalfSize: true, preferUniformBaseplates: true });
    const uniform = screen.getByRole('switch', { name: 'Uniform baseplates' });

    expect(uniform).toBeDisabled();
    expect(uniform).not.toBeChecked();
    expect(uniform).toHaveAccessibleDescription('Not used with a half-size grid.');
  });
});

describe('BinOptions baseplate holes', () => {
  it('toggles magnet holes in baseplates and describes the taller floored plate', async () => {
    const user = userEvent.setup();
    const props = renderOptions();
    const toggle = screen.getByRole('switch', { name: 'Magnet holes in baseplates' });
    expect(toggle).toHaveAccessibleDescription(/solid floor under the 5 mm frame/);
    expect(toggle).toHaveAccessibleDescription(/7.5 mm in total/);
    expect(toggle).toHaveAccessibleDescription(/spacers stay 5 mm/);
    await user.click(toggle);
    expect(props.setBaseplateMagnets).toHaveBeenCalledWith(true);
  });

  it('toggles screw holes in baseplates and describes the countersink', async () => {
    const user = userEvent.setup();
    const props = renderOptions();
    const toggle = screen.getByRole('switch', { name: 'Screw holes in baseplates' });
    expect(toggle).toHaveAccessibleDescription(/Ø6 mm countersink/);
    expect(toggle).toHaveAccessibleDescription(/M3 flat-head screw sits flush/);
    await user.click(toggle);
    expect(props.setBaseplateScrews).toHaveBeenCalledWith(true);
  });

  it('shows the magnet size steppers when only baseplate magnets are on', () => {
    renderOptions({ baseplateMagnets: true });
    expect(screen.getByRole('button', { name: 'Larger magnet diameter' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Thicker magnet' })).toBeEnabled();
  });
});
